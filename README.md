# Health Digital Dashboard

Health Digital Dashboard is a full-stack web application designed to simplify healthcare data collection, reporting, and analysis. It enables healthcare facilities and organizations to import, centralize, and visualize health data through a modern dashboard.

The application transforms spreadsheet-based health records into meaningful insights, supporting efficient reporting, performance monitoring, and data-driven decision-making.

## Key Features

- Health data import through CSV and Excel files
- Centralized health records management
- Interactive health analytics dashboard
- Monthly healthcare reporting
- Clinic-level performance monitoring
- Patient demographic statistics
- Consultation and patient volume tracking
- Automated data aggregation
- Responsive user interface

## Technology Stack

| Technology | Purpose |
|------------|---------|
| Next.js | Full-stack application framework |
| TypeScript | Type-safe application development |
| Tailwind CSS | Responsive styling |
| shadcn/ui | User interface components |
| MongoDB | Database and data storage |
| Next.js API Routes | Backend API endpoints |

## System Architecture

The application follows a modular architecture that separates the user interface, business logic, API endpoints, and database operations to improve maintainability and scalability.

## Project Structure

```text
app/
├── page.tsx
├── dashboard/
│   └── page.tsx
└── api/
    ├── upload/
    │   └── route.ts
    └── summary/
        └── route.ts

components/
lib/
├── db.ts
├── csv.ts
└── aggregation.ts

models/
.env.example
```

## Data Import

The application supports the following file formats:

- CSV (.csv)
- Excel (.xlsx)
- Excel (.xls)

Uploaded files must contain the following columns:

| Column | Description |
|--------|-------------|
| clinic_name | Name of the healthcare facility |
| reporting_month | Reporting period (YYYY-MM) |
| consultations | Total number of consultations |
| under_five | Number of patients under five years old |
| female_patients | Number of female patients |
| male_patients | Number of male patients |

## Getting Started

### Prerequisites

- Node.js
- npm
- MongoDB database

### Installation

Install the project dependencies:

```bash
npm install
```

Create a `.env.local` file using `.env.example` and configure your MongoDB connection:

```env
MONGODB_URI=your_mongodb_connection_string
```

Start the development server:

```bash
npm run dev
```



## Use Cases

- Healthcare facilities
- Hospitals and clinics
- Public health departments
- Healthcare management organizations
- Health research and reporting programs
- Digital health initiatives

## Future Enhancements

- Authentication and role-based access control
- Advanced analytics and reporting
- Automated report generation
- Multi-facility management
- Historical data comparison
- Geographic health data visualization
- Integration with external health information systems

## Project Status

The current version provides the core functionality for healthcare data import, storage, aggregation, and visualization.

Authentication and authorization are not yet implemented. The application should not be publicly deployed with sensitive healthcare data until appropriate security controls are in place.
