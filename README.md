# Health Digital Dashboard (NGO)

Production-ready foundation for a mini digital health dashboard used by NGO managers.

## Stack

- Next.js (App Router)
- TypeScript
- Tailwind CSS
- shadcn/ui
- MongoDB

## Scope

- Upload clinic data via CSV
- Store records in MongoDB
- View read-only manager summary dashboard
- No authentication/authorization in this version

## Project Structure

```text
app/
	page.tsx
	dashboard/page.tsx
	api/
		upload/route.ts
		summary/route.ts
components/
lib/
	db.ts
	csv.ts
	aggregation.ts
models/
.env.example
```

## Architecture Rules

- API routes handle request/response only
- `lib/` contains business logic and data processing
- `models/` defines MongoDB document contracts
- `components/` contains UI primitives

## Environment

Copy `.env.example` to `.env.local` and update:

`MONGODB_URI`

## Upload Format

Supported file types:

- `.csv`
- `.xlsx`
- `.xls`

Required columns in header row:

Upload files must include these headers:

- `clinic_name`
- `reporting_month` (`YYYY-MM`)
- `consultations`
- `under_five`
- `female_patients`
- `male_patients`

## Run Locally

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.
