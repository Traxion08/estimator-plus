# Autoestimator — Comprehensive Repository Audit Report (Stage 1)

**Branch:** `feature/production-safe-refactoring`  
**Repository:** `Traxion08/estimator-plus`  
**Audit Date:** 2026-12-15  
**Production Safety Status:** Read-only audit; zero production code, deployment settings, or database records modified.

---

## 1. Existing Architecture

Autoestimator is a multi-application dealership accessory quotation, CRM enquiry, and warehouse inventory platform consisting of three separate applications plus cloud infrastructure configs:

1. **Expo Client (`app/`, `lib/`, `data/`) — Active Production Client:**
   - React Native + Expo Router (`SDK 57`) compiled for **Web** (`expo export -p web` → `dist/` served by Nginx + `apk-proxy.mjs`) and **Android APK** (`eas build -p android --profile preview`).
   - Connects **directly** to Supabase Cloud (`@supabase/supabase-js`) for PostgreSQL CRUD and Realtime subscriptions, with an offline mirror in `localStorage` (Web) and `AsyncStorage` (Mobile) inside `data/store.ts`.
2. **Next.js Admin Dashboard (`admin/`) — Separate Web Admin:**
   - Next.js `14.2.5` App Router dashboard connecting directly to Supabase (`admin/lib/supabase.ts`), deployed to `/admin*` via `vercel.json`.
3. **NestJS Backend API (`backend/`) — Standalone API (Not Wired to Clients):**
   - NestJS `10` + TypeORM `0.3` + PostgreSQL + Passport JWT + `RolesGuard` + Socket.IO (`backend/src/`).
   - Configured for `/api/*` in `vercel.json` and `render.yaml`, with `GET /api/health` checking PostgreSQL connectivity. Currently bypassed by both Expo and Next.js clients.

---

## 2. Complete Directory Structure

```text
├── app/                          # Expo Router screens (17 TSX files)
│   ├── _layout.tsx               # Root auth guard, theme provider, presence heartbeat
│   ├── index.tsx                 # Dealership Dashboard & KPIs
│   ├── login.tsx                 # Staff sign-in & APK switcher
│   ├── download.tsx              # Android APK download & QR page
│   ├── estimate.tsx              # Vehicle + Accessory quotation builder (~2,489 lines)
│   ├── enquiry.tsx               # New Customer Enquiry form
│   ├── enquiries.tsx             # Enquiries list, filters & follow-up alerts
│   ├── enquiry-review.tsx        # Single enquiry CRM, billing, WhatsApp, Print, Share+Photos
│   ├── admin.tsx                 # Admin Console hub
│   ├── admin-accessories.tsx     # Accessory Master + photo upload/preview
│   ├── admin-assets.tsx          # Segment asset & quick stock movement manager
│   ├── admin-branches.tsx        # Dealership branch manager
│   ├── admin-reports.tsx         # Sales & enquiry analytics
│   ├── admin-stock.tsx           # Warehouse Stock, Excel sync & Stock Transfers (~1,823 lines)
│   ├── admin-users.tsx           # Staff accounts & granular permissions (~1,236 lines)
│   └── admin-vehicles.tsx        # Vehicle Master catalog
├── data/
│   ├── store.ts                  # Monolithic data layer (~1,029 lines): Auth, CRUD, Realtime, Cache
│   └── stockManagement.ts        # Segment asset & stock movement helpers
├── lib/                          # Shared UI, Theme, BottomBar, Navbar, PDF, Excel, Image helpers
├── admin/                        # Next.js 14 Admin Dashboard (app/, components/, lib/)
├── backend/                      # NestJS 10 API (auth, user, vehicle, accessory, stock, enquiry, events, health, download)
├── supabase/
│   └── security_hardening.sql    # Staged pgcrypto RPC + RLS hardening script
├── gcp/                          # Staged GCP Cloud Run + Global Load Balancer scripts (not deployed)
├── public/downloads/             # Static APK hosting (autobahn-mahindra.apk)
├── docs/                         # Generated architecture & presentation PDFs + stock docs
├── supabase-schema.sql           # Core 7-table schema & permissive beta RLS policies
├── Dockerfile / nginx.conf       # Expo web container + APK proxy
├── docker-compose*.yml           # Local & production container orchestration
└── vercel.json / eas.json        # Vercel multi-service & Expo EAS build configs
```

---

## 3. Programming Languages

- **TypeScript (`~5.8.3` root, `^5` admin, `^5.3.3` backend):** Primary language across Expo UI, data store, Next.js admin, and NestJS API.
- **SQL (PostgreSQL):** `supabase-schema.sql`, `supabase/security_hardening.sql`.
- **JavaScript / MJS:** Configs (`metro.config.js`, `admin/next.config.js`, `admin/postcss.config.js`) and `apk-proxy.mjs`.
- **Shell / Batch / YAML / JSON:** `deploy.sh`, `deploy.bat`, `gcp/setup-gcp-lb.sh`, `gcp/cloudbuild.yaml`, `render.yaml`, `docker-compose*.yml`, `vercel.json`, `eas.json`, `app.json`.

---

## 4. Frameworks & Libraries

- **Root (`package.json`):** Expo `^57.0.20`, Expo Router `^57.0.19`, React `^19.2.8`, React Native `^0.86.3`, React Native Web `^0.21.2`, `@supabase/supabase-js` `^2.119.0`, `xlsx` `^0.18.5`, `expo-print`, `expo-sharing`, `expo-document-picker`, `expo-file-system`, `expo-notifications`, `@react-native-async-storage/async-storage`.
- **Admin (`admin/package.json`):** Next.js `14.2.5`, React `18.3.1`, Tailwind CSS `^3.4.14`, `@supabase/supabase-js` `^2.45.4`, `recharts` `^2.12.7`, `lucide-react` `^0.447.0`, `xlsx` `^0.18.5`, `clsx`.
- **Backend (`backend/package.json`):** NestJS `^10.3.0`, TypeORM `^0.3.19`, `pg` `^8.11.3`, `@nestjs/jwt`, `passport-jwt`, `bcryptjs`, `class-validator`, `class-transformer`, `socket.io`.

---

## 5. Dependency Inventory Summary

*(See `DEPENDENCY_AUDIT.md` for full package-by-package and file-by-file breakdown.)*
- `@supabase/supabase-js` and `xlsx` are duplicated across both root (`app/`) and `admin/` (independent lockfiles).
- `backend/` maintains its own PostgreSQL (`pg` + `typeorm`) and `bcryptjs` stack independent of Supabase Auth.
- `backend/` has `@nestjs/testing` and `jest` configured, but **0 `.spec.ts` unit test files** currently exist.

---

## 6. Duplicate Implementations

1. **Dual Admin UIs:** `app/admin-*.tsx` in Expo and `admin/app/(dashboard)/*` in Next.js both manage vehicles, accessories, branches, users, enquiries, and inventory against the same Supabase tables.
2. **Duplicate Excel Inventory Parsers:** `lib/excelInventory.ts` (Expo) and `admin/lib/excelInventory.ts` + `admin/lib/csvParser.ts` (Next.js).
3. **Dual Backend / Data Layers:** `data/store.ts` (direct Supabase REST) duplicates domain CRUD implemented in `backend/src/*` (NestJS + TypeORM).
4. **Duplicate APK Binary:** `autobahn-mahindra.apk` exists in root (`.gitignore`d/stale) as well as `public/downloads/autobahn-mahindra.apk`.

---

## 7. Unused Packages & 8. Unused Source Files

*(Detailed in `DEPENDENCY_AUDIT.md`.)*
- Root `package.json`: All listed runtime dependencies are actively imported across `app/` and `lib/` (except `@expo/ngrok` which is dev-only tunneling).
- Root unused/redundant files flagged for review (not deleted yet): `autobahn-mahindra.apk` (root duplicate), `expo-log.txt` (stale local log), `deploy.bat` / `deploy.sh` (legacy manual scripts), `backend/vercel.json` (superseded by root `vercel.json`).

---

## 9. Deprecated Functions & Patterns

- `expo-file-system/legacy` imported in `app/admin-stock.tsx` and `lib/accessoryImage.ts` (retained intentionally for Expo SDK 57 compatibility until migrated cleanly to new `FileSystem` API).
- `data/store.ts` `loadSession()` trusts client-side `JSON.parse()` from `localStorage`/`AsyncStorage` without server JWT validation.

---

## 10. Security Vulnerabilities

1. **Permissive Live RLS (`supabase-schema.sql` lines 128–144):** All 7 tables (`vehicles`, `accessories`, `branches`, `app_users`, `stock_records`, `enquiries`, `user_presence`) currently allow `FOR ALL USING (true) WITH CHECK (true)` to anyone with the public `anon` key. *(Staged fix ready in `supabase/security_hardening.sql` — not yet applied to live DB to avoid breaking active staff.)*
2. **Plaintext Passwords in `app_users`:** `authenticate()` in `data/store.ts` compares `row.password === cleanPassword` in client JS against `app_users.password`. (`loadUsers()` and `SESSION_KEY` were hardened in commit `9524d9c` to strip passwords from memory/cache, but DB storage still needs `pgcrypto` / Supabase Auth cutover.)
3. **Hardcoded Fallback Keys (`lib/supabase.ts`):** Fallback `SUPABASE_URL` and `SUPABASE_ANON_KEY` exist in code because Vercel container build logs showed those build args were unset.
4. **Missing Role Guards on NestJS `EnquiryController`:** `user`, `accessory`, `stock`, and `vehicle` controllers have `RolesGuard` (`9524d9c`), while `backend/src/enquiry/enquiry.controller.ts` still uses `JwtAuthGuard` only.
5. **Client-Side Authorization Only:** Expo route guards (`router.replace("/")`) only run in client JS; server-side RLS / API enforcement is required for true security.

---

## 11. Database Inconsistencies

1. **`user_presence` Table Missing Live:** Live browser tests show `POST .../rest/v1/user_presence` returning **HTTP 404** (heartbeat in `app/_layout.tsx` fails silently).
2. **Schema Drift (`accessories`):** `data/store.ts` writes `segment` and `image_url` with JSON-in-`description` fallback because the live `accessories` table may lack those columns.
3. **Transfer Metadata Overload (`stock_records`):** Stock transfers currently encode `transferMode`, `destination`, `remarks`, and `proofImageUrl` inside `stock_records.notes` (`__TRANSFER__:` prefix) rather than a dedicated `stock_transfers` table or columns.
4. **Two Separate Schemas:** `supabase-schema.sql` (Supabase) and TypeORM entities (`backend/src/*/*.entity.ts`) are not synchronized by a single migration pipeline.

---

## 12. Performance Issues

1. **Monolithic Screens & Data Layer:**
   - `app/estimate.tsx` (~2,489 lines), `app/admin-stock.tsx` (~1,823 lines), `app/admin-users.tsx` (~1,236 lines), and `data/store.ts` (~1,029 lines) mix UI, state, pricing math, and persistence in single files.
2. **Full-Table Fetches (`select("*")`) & No Pagination:**
   - `loadEnquiries()`, `loadStock()`, `loadAccessories()`, and `loadVehicles()` fetch entire tables on mount and on every Realtime event without pagination or selective column projection.
3. **Inline Base64 Media Bloat:**
   - Accessory photos and transfer proofs stored as base64 data URIs inside `accessories` / `stock_records` rows inflate JSON payloads until migrated to Supabase Storage.
4. **Pricing Calculation Discrepancy (`app/estimate.tsx` lines 241–249):**
   - `gstTotal` is computed on pre-discount `(price + install) * quantity` rather than post-discount taxable amount, and `partsSubtotal` uses `item.accessory.price` instead of `selectedVariant.price` when a color variant is active.

---

## 13. Deployment Risks

1. **Vercel Container Registry Quota (`estimator-plus`):** Recent Vercel deploys for `app` failed at image push with `denied: repository has reached the maximum allowed number of images` (`vercel.json` uses `"runtime": "container"` for `app` and `backend`).
2. **Missing Vercel Build Args:** `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` were missing during container build, making `lib/supabase.ts` fallbacks critical until configured in Vercel.
3. **Zero Automated Tests:** `backend/` has 0 `.spec.ts` files and root has no Jest/Vitest pricing or store tests.

---

## 14. Recommended Improvements & Staged Plan

All work proceeds on `feature/production-safe-refactoring` without touching `main` or live production:

- **Stage 2:** Remove/clean verified dead files/unused deps (`DEPENDENCY_AUDIT.md`) + verify builds.
- **Stage 3:** Extract domain services (`services/auth`, `services/vehicles`, `services/accessories`, `services/enquiries`, `services/inventory`, `services/transfers`, `services/reports`) while keeping `data/store.ts` as a backward-compatible facade.
- **Stage 4:** Create `services/pricing/estimateCalculator.ts` with exact Discount → GST → Rounding rules + variant price support + automated Jest unit tests.
- **Stage 5:** Formalize inventory transaction service (`inward`, `adjustment`, `deduction`, `branch_transfer`, `dealer_transfer`) with negative-stock prevention, duplicate-transfer protection, and additive SQL migration for `stock_transfers` / `user_presence` / `accessories.image_url`.
- **Stage 6:** Consolidate NestJS modules (`AuthModule`, `UsersModule`, `BranchesModule`, `VehiclesModule`, `AccessoriesModule`, `EstimatesModule`, `EnquiriesModule`, `InventoryModule`, `TransfersModule`, `ReportsModule`) + add `RolesGuard` to `EnquiryController`.
- **Stage 7:** Security cutover plan + staging Supabase RLS testing.
- **Stage 8–10:** Query pagination, Supabase Storage media migration, full regression suite, and Vercel Preview verification.
