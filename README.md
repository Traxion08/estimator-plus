# Accessory Estimator

Accessory Estimator is a dealership application for preparing vehicle accessory quotations and handling related enquiry, catalog, branch, and stock workflows. The repository contains an Expo mobile/web client, a separate Next.js administration dashboard, and a NestJS API.

## Applications

- **Expo client (`app/`, `lib/`)** — React Native with Expo Router. Staff can browse vehicles and compatible accessories, build and price quotations, review enquiries, export quotations as PDFs, and share them through WhatsApp.
- **Administration dashboard (`admin/`)** — Next.js tools for managing accessories, vehicles, branches, inventory, enquiries, users, reports, and system data.
- **API (`backend/`)** — NestJS REST and Socket.IO services with PostgreSQL persistence, JWT authentication, and a database-aware health endpoint.

## Architecture and data flow

The Expo client and administration dashboard currently connect directly to Supabase, including its Realtime service. They do **not** use the NestJS API. The API is a separate implementation backed by PostgreSQL; its data and authentication are not currently integrated with the client applications.

`supabase-schema.sql` describes the Supabase schema used by the clients. The API's PostgreSQL schema is managed separately, and no production migration set is checked in.

## Run locally

Install the Expo client dependencies from the repository root and start the web app:

```bash
npm ci
npm run web
```

For Android development and a static web export:

```bash
npm run android
npm run build
```

The administration dashboard and API have independent dependencies:

```bash
cd admin
pnpm install --frozen-lockfile
pnpm run dev
```

```bash
cd backend
npm ci
npm run start:dev
```

## Configuration

Use `.env.example` as the variable-name reference. The Expo client requires `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY`. The dashboard requires `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`. These are public client-side values; never use a Supabase `service_role` or secret key in either app.

The API requires a private `DATABASE_URL` (or its documented `DB_*` connection settings) and a `JWT_SECRET` of at least 32 characters in production. Configure `ALLOWED_ORIGINS` with the exact browser origins allowed to call the API.

## Deployment

- `vercel.json` describes a Vercel multi-service deployment for the Expo client, API, and dashboard.
- `render.yaml` describes a separate Render deployment for the API.
- `Dockerfile`, `admin/Dockerfile`, and the Compose files describe container builds and a self-hosted stack.

These files describe deployment configuration; they do not prove that every hosted project is healthy or that one project is a failover for another. Check each provider's live deployment status, logs, domains, and environment settings before changing production routing.

## Production readiness

The current architecture is **not ready for production use with real customer data**:

- The Supabase policies in `supabase-schema.sql` grant overly broad anonymous access, and demo credentials are stored in plaintext. Replace these policies and authentication flows before exposing customer data.
- The mobile client and dashboard bypass the NestJS API, leaving separate data and authorization paths to reconcile.
- The API has no checked-in database migrations or documented production schema-upgrade process.
- Client-side role checks and demo authentication are not a substitute for server-validated authorization.
- Credential-looking values were previously committed. Removing them from current files does not remove them from Git history; rotate affected keys, passwords, and JWT secrets.
- Backups, monitoring, rate limits, recovery procedures, and live latency/availability checks still need to be established.

The API health route is `GET /api/health`; it checks the PostgreSQL connection. Production API startup rejects a missing or short JWT secret, and TypeORM schema synchronization is disabled in production.
