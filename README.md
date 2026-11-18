# Accessory Estimator

Accessory Estimator is a cross-platform dealership app for creating accessory quotations and managing customer follow-ups, catalog data, branches, staff, and stock. It includes a responsive web app, an Android app built with Expo, and a separate administration dashboard.

## Project overview

- **Expo client:** React Native and Expo Router; supports vehicle/accessory selection, quote calculations, PDF export, WhatsApp sharing, CRM follow-ups, local notifications, and theme switching.
- **Administration dashboard:** Next.js app for catalog, inventory, enquiry, branch, user, and reporting workflows.
- **NestJS API:** Separate PostgreSQL-backed service with JWT authentication, REST endpoints, health checks, and Socket.IO events.
- **Data services:** The Expo client and dashboard currently access Supabase directly. They are **not connected to the NestJS API**; the API is a separate implementation and its PostgreSQL data is not the clients' current data source.

## Repository deployment configuration

- `vercel.json` describes a Vercel multi-service deployment for the Expo app, API, and admin dashboard.
- `render.yaml` describes a separate free-tier Render deployment for the NestJS API.
- `docker-compose.production.yml` describes a self-hosted PostgreSQL, API, web, and admin stack.

These files show intended deployment configurations only. They do not confirm that a production deployment is active, healthy, or configured as a backup. The Render free plan may sleep when idle and is not a high-availability backup.

## Run locally

Install the root dependencies and start the Expo app:

```bash
npm ci
npm run web
```

For Android:

```bash
npm run android
```

Build the static web app:

```bash
npm run build
```

The admin app and backend have separate dependencies:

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

Copy `.env.example` to `.env` and set values for the services you run. The Expo and Next.js Supabase URL/key variables are public build-time configuration; use only a Supabase publishable/anon key there. **Never place a Supabase secret/service-role key in client configuration.**

The backend requires a private `DATABASE_URL` (or the `DB_*` connection variables) and a `JWT_SECRET` of at least 32 characters in production. Set `ALLOWED_ORIGINS` to the exact browser origins allowed to call the API. Docker builds need the Supabase public URL and publishable/anon key at build time.

## Production readiness

The project is **not production-ready as currently structured**:

- The mobile client and admin dashboard bypass the NestJS API and connect directly to Supabase.
- `supabase-schema.sql` grants anonymous full access to every table, including user and enquiry data, and stores demo passwords as plain text. These policies and authentication flows must be replaced before real customer data is used.
- The NestJS service has no checked-in database migrations. Production schema provisioning and upgrade procedures need to be added before the API can be deployed against a fresh database.
- Previously committed deployment/client configuration contained credential-looking Supabase, database, and JWT values. The current files no longer embed those values, but removing them from the working tree does not invalidate Git history: rotate the affected Supabase keys, database password, and JWT secret before deployment.
- The backend and admin/demo authentication paths need a unified, server-validated authorization design. Do not rely on client-side roles or demo credentials for access control.
- Production availability and performance have not been verified against live deployments. Configure database backups, monitoring, rate limits, HTTPS, and a recovery plan before launch.

The backend health endpoint is `GET /api/health`; it checks the PostgreSQL connection. Docker Compose health checks use that route. Production startup rejects a missing/short JWT secret, and TypeORM schema synchronization is disabled in production.

## Performance and deployment checks

Builds and local tests can validate the checked-out code, but they do not measure live service latency or verify a Vercel/Render deployment. Review deployment status, logs, domains, and backup/failover behavior in the hosting accounts before treating any deployment as production or as a backup.
