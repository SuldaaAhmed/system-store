# system-store

Monorepo-style workspace for **System Store**.

- **Root** — original Next.js backend (API routes under `src/app/api/v1`,
  Prisma schema, modules, services and tests).
- **`frontend-store/`** — complete Next.js frontend (App Router) with the
  dashboard, all feature modules, UI components and a typed API layer. The
  existing backend API routes are preserved inside
  `frontend-store/src/app/api/v1`.

See [`frontend-store/README.md`](frontend-store/README.md) for setup and
architecture details.
