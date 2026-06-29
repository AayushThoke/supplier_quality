# Weatherford Supplier Quality Collaboration Portal

Enterprise-grade static prototype built with Next.js App Router, React, TypeScript, Tailwind CSS, React Hook Form, Zod, TanStack Query, Recharts, Framer Motion, and Lucide icons.

## Demo accounts

- Supplier: supplier@demo.com / supplier123
- SQE: sqe@demo.com / sqe123
- Management: management@demo.com / manager123
- Admin: admin@demo.com / admin123

## Implemented modules

Dashboard, NCR, SCAR, Assessments, Documents, Notifications, Analytics, Profile, Settings, and Admin. All workflows use local state persisted to LocalStorage, backed by src/data/database.json.

## Workflows represented

- NCR: open, supplier review, response, SQE review, close, raise SCAR
- SCAR: issue, root cause analysis, evidence, review, verification, closure
- Assessments: answer, score, submit, review
- Documents: search, filter, preview, simulated download, mock upload
- Notifications: generate, read, mark read
- Dashboard: KPI updates, charts, risk indicators

## Run

Install dependencies, then run the development server:

```bash
pnpm install
pnpm dev
```

The app is entirely frontend-only and uses no backend, database server, external API, or paid service.
