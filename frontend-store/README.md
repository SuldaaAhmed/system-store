# System Store — Frontend

The web frontend for **System Store**, an inventory, stock, delivery and sales
management system. Built with Next.js (App Router), React, TypeScript,
Tailwind CSS, TanStack Query and Radix UI.

The project also preserves the existing backend API routes under
`src/app/api/v1` together with their supporting modules, so the frontend and
API can run from a single Next.js application.

## Getting started

```bash
cp .env.example .env.local   # adjust values if needed
npm install
npm run dev
```

Open http://localhost:3000. You will be redirected to `/login` and then to the
dashboard after authentication.

## Scripts

| Script | Description |
| --- | --- |
| `npm run dev` | Start the development server |
| `npm run build` | Create a production build |
| `npm run start` | Start the production server |
| `npm run lint` | Run ESLint |
| `npm run typecheck` | Run TypeScript without emitting |
| `npm run prisma:generate` | Generate the Prisma client |
| `npm run prisma:migrate` | Run Prisma migrations |
| `npm run prisma:seed` | Seed the database |

## Environment variables

| Variable | Description |
| --- | --- |
| `NEXT_PUBLIC_APP_NAME` | Display name used across the UI |
| `NEXT_PUBLIC_API_URL` | Base URL for API requests (defaults to `/api/v1`) |
| `NEXT_PUBLIC_CURRENCY` | Default currency code (defaults to `USD`) |
| `API_PROXY_URL` | Optional origin to proxy `/api/v1` requests to |
| `DATABASE_URL` | PostgreSQL connection string for Prisma |
| `JWT_SECRET` / `JWT_REFRESH_SECRET` | Secrets used by the API |

## Project structure

```text
src/
├── app/                 # App Router routes (auth + dashboard groups)
│   ├── (auth)/          # Login
│   ├── (dashboard)/     # All authenticated module pages
│   └── api/v1/          # Preserved backend API routes
├── components/
│   ├── ui/              # Reusable UI primitives
│   ├── layout/          # Shell, sidebar, topbar, breadcrumbs
│   └── shared/          # Data table, filters, guards, PDF helpers
├── features/            # Feature modules (components, hooks, schemas, types)
├── hooks/               # Cross-cutting React hooks
├── lib/                 # API client, auth, permissions, formatters
├── providers/           # Query, auth, theme and toast providers
├── services/            # Typed API service layer
├── types/               # Shared TypeScript types
└── middleware.ts        # Route protection
```

## Architecture notes

- **API layer** — `src/lib/api-client.ts` wraps Axios with token injection,
  automatic refresh and normalized errors. `src/services/*` exposes typed
  functions for every endpoint in `src/lib/api-endpoints.ts`.
- **Data fetching** — TanStack Query hooks live in each feature's `hooks/`
  folder. Mutations invalidate the relevant query keys and show toasts.
- **Auth** — tokens are stored in cookies so `middleware.ts` can protect routes
  on the server. `AuthProvider` exposes the current user and permissions.
- **Permissions** — `src/lib/permissions.ts` defines permission keys;
  `PermissionGuard` and `usePermissions()` enforce them in the UI.
- **Forms** — React Hook Form + Zod schemas, with shared UI primitives.
- **Reports** — `src/features/reports/report-definitions.ts` describes each
  report; pages render filters, a table and PDF/print actions from one
  definition.

## Backend

The original backend lives at the repository root. Its API routes are copied
into this project under `src/app/api/v1` so the frontend is self-contained.
Prisma schema, seeds and tests are preserved as well.