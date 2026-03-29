import {
  HealthRecordInput,
  validateReportingMonth,
} from "@/models/health-record";
import JSZip from "jszip";
import * as XLSX from "xlsx";

interface ParsedCsvRow {
  [key: string]: string;
}

export interface ParsedFileResult {
  fileName: string;
  records: HealthRecordInput[];
  rowCount: number;
  errors: string[];
}

const REQUIRED_HEADERS = [
  "clinic_name",
  "reporting_month",
  "consultations",
  "under_five",
  "female_patients",
  "male_patients",
] as const;

function normalizeHeader(value: string): string {
  return value.trim().toLowerCase().replace(/[\s-]+/g, "_");
}

function parseCsvLine(line: string): string[] {
  const values: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let index = 0; index < line.length; index += 1) {
    const char = line[index];
    const next = line[index + 1];

    if (char === '"') {
      if (inQuotes && next === '"') {
        current += '"';
        index += 1;
      } else {
        inQuotes = !inQuotes;
      }
      continue;
    }

    if (char === "," && !inQuotes) {
      values.push(current.trim());
      current = "";
      continue;
    }

    current += char;
  }

  values.push(current.trim());
  return values;
}

function validateHeaders(headers: string[]) {
  for (const requiredHeader of REQUIRED_HEADERS) {
    if (!headers.includes(requiredHeader)) {
      throw new Error(`Missing required column: ${requiredHeader}`);
    }
  }
}

function rowsFromCsvContent(content: string): ParsedCsvRow[] {
  const lines = content
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  if (lines.length < 2) {
    throw new Error("CSV file must include a header row and at least one data row.");
  }

  const headers = parseCsvLine(lines[0]).map(normalizeHeader);
  validateHeaders(headers);

  return lines.slice(1).map((line) => {
    const values = parseCsvLine(line);
    const row: ParsedCsvRow = {};
    headers.forEach((header, headerIndex) => {
      row[header] = (values[headerIndex] ?? "").trim();
    });
    return row;
  });
}

function rowsFromExcelBuffer(content: ArrayBuffer): ParsedCsvRow[] {
  const workbook = XLSX.read(new Uint8Array(content), { type: "array" });
  const firstSheetName = workbook.SheetNames[0];

  if (!firstSheetName) {
    throw new Error("Excel file must contain at least one worksheet.");
  }

  const worksheet = workbook.Sheets[firstSheetName];
  const matrix = XLSX.utils.sheet_to_json<(string | number)[]>(worksheet, {
    header: 1,
    raw: false,
    blankrows: false,
    defval: "",
  });

  const nonEmptyRows = matrix
    .map((row) => row.map((cell) => String(cell ?? "").trim()))
    .filter((row) => row.some((cell) => cell.length > 0));

  if (nonEmptyRows.length < 2) {
    throw new Error("Excel file must include a header row and at least one data row.");
  }

  const headers = nonEmptyRows[0].map(normalizeHeader);
  validateHeaders(headers);

  return nonEmptyRows.slice(1).map((values) => {
    const row: ParsedCsvRow = {};
    headers.forEach((header, headerIndex) => {
      row[header] = (values[headerIndex] ?? "").trim();
    });
    return row;
  });
}

function parseNonNegativeNumber(rawValue: string, fieldName: string): number {
  const value = Number(rawValue);
  if (!Number.isFinite(value) || value < 0) {
    throw new Error(`Invalid numeric value for ${fieldName}.`);
  }
  return value;
}

function toHealthRecordInput(row: ParsedCsvRow, rowIndex: number): HealthRecordInput {
  const clinicName = row.clinic_name?.trim();
  const reportingMonth = row.reporting_month?.trim();

  if (!clinicName) {
    throw new Error(`Row ${rowIndex}: clinic_name is required.`);
  }

  if (!reportingMonth || !validateReportingMonth(reportingMonth)) {
    throw new Error(`Row ${rowIndex}: reporting_month must use YYYY-MM format.`);
  }

  return {
    clinicName,
    reportingMonth,
    metrics: {
      consultations: parseNonNegativeNumber(
        row.consultations,
        `consultations (row ${rowIndex})`,
      ),
      underFive: parseNonNegativeNumber(
        row.under_five,
        `under_five (row ${rowIndex})`,
      ),
      femalePatients: parseNonNegativeNumber(
        row.female_patients,
        `female_patients (row ${rowIndex})`,
      ),
      malePatients: parseNonNegativeNumber(
        row.male_patients,
        `male_patients (row ${rowIndex})`,
      ),
    },
  };
}

async function parseBufferByExtension(
  fileName: string,
  buffer: ArrayBuffer,
): Promise<HealthRecordInput[]> {
  const lower = fileName.toLowerCase();
  let rows: ParsedCsvRow[];

  if (lower.endsWith(".csv")) {
    const text = new TextDecoder().decode(buffer);
    rows = rowsFromCsvContent(text);
  } else if (lower.endsWith(".xlsx") || lower.endsWith(".xls")) {
    rows = rowsFromExcelBuffer(buffer);
  } else {
    throw new Error("Only CSV, XLSX, and XLS uploads are supported.");
  }

  return rows.map((row, rowIndex) => toHealthRecordInput(row, rowIndex + 2));
}

async function parseSingleFile(file: File): Promise<ParsedFileResult> {
  try {
    const buffer = await file.arrayBuffer();
    const records = await parseBufferByExtension(file.name, buffer);
    return {
      fileName: file.name,
      records,
      rowCount: records.length,
      errors: [],
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to parse file.";
    return {
      fileName: file.name,
      records: [],
      rowCount: 0,
      errors: [message],
    };
  }
}

async function parseZipFile(file: File): Promise<ParsedFileResult[]> {
  const results: ParsedFileResult[] = [];
  try {
    const zip = await JSZip.loadAsync(await file.arrayBuffer());
    const entries = Object.values(zip.files).filter((entry) => !entry.dir);

    if (entries.length === 0) {
      return [
        {
          fileName: file.name,
          records: [],
          rowCount: 0,
          errors: ["ZIP archive is empty."],
        },
      ];
    }

    for (const entry of entries) {
      const entryName = entry.name;
      const lower = entryName.toLowerCase();
      if (
        !lower.endsWith(".csv") &&
        !lower.endsWith(".xlsx") &&
        !lower.endsWith(".xls")
      ) {
        results.push({
          fileName: entryName,
          records: [],
          rowCount: 0,
          errors: ["Unsupported file type inside ZIP."],
        });
        continue;
      }

      try {
        const buffer = await entry.async("arraybuffer");
        const records = await parseBufferByExtension(entryName, buffer);
        results.push({
          fileName: entryName,
          records,
          rowCount: records.length,
          errors: [],
        });
      } catch (error) {
        const message = error instanceof Error ? error.message : "Unable to parse file.";
        results.push({
          fileName: entryName,
          records: [],
          rowCount: 0,
          errors: [message],
        });
      }
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to read ZIP archive.";
    results.push({ fileName: file.name, records: [], rowCount: 0, errors: [message] });
  }

  return results;
}

export async function parseUploadFile(file: File): Promise<HealthRecordInput[]> {
  const result = await parseSingleFile(file);
  if (result.errors.length > 0) {
    throw new Error(result.errors[0]);
  }
  return result.records;
}

export async function parseUploadFiles(files: File[]): Promise<ParsedFileResult[]> {
  const results: ParsedFileResult[] = [];

  for (const file of files) {
    const lower = file.name.toLowerCase();
    if (lower.endsWith(".zip")) {
      const zipResults = await parseZipFile(file);
      results.push(...zipResults);
    } else {
      const single = await parseSingleFile(file);
      results.push(single);
    }
  }

  return results;
}
