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

## Single-store transfers

StockFlow manages Main Warehouse inventory. Use **Stock Out ? New ? Transfer Out** to dispatch to a manually entered external store, and **Stock In ? New ? Transfer In** to record goods from a manually entered external store. The **Reports ? Transfers** report provides history and links to the records.

The single-store migration keeps prior warehouse records and stock balances for historical compatibility. New transfers use the existing Main Warehouse balance and require ordinary stock permissions. Apply the forward migration with `npx prisma migrate deploy` from the backend directory with the intended database configuration.
