<div align="center">

# 🚘 Autoestimator — Dealership Accessory & Inventory Platform

**Showroom Quotation Builder • Accessory Photo Catalog • Stock & Inter-Branch/Dealer Transfers • Customer CRM**

[![Expo SDK 57](https://img.shields.io/badge/Expo-SDK%2057-000020?style=for-the-badge&logo=expo&logoColor=white)](https://expo.dev/)
[![React Native Web](https://img.shields.io/badge/Web%20%2B%20Android-React%20Native-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://reactnative.dev/)
[![Next.js Admin](https://img.shields.io/badge/Admin-Next.js-000000?style=for-the-badge&logo=nextdotjs&logoColor=white)](./admin)
[![NestJS API](https://img.shields.io/badge/API-NestJS-E0234E?style=for-the-badge&logo=nestjs&logoColor=white)](./backend)
[![Supabase](https://img.shields.io/badge/Database-Supabase%20%2B%20Postgres-3ECF8E?style=for-the-badge&logo=supabase&logoColor=white)](./supabase-schema.sql)

</div>

---

## ✨ What Autoestimator Does

**Autoestimator** is a multi-platform dealership operations suite built for showroom sales consultants, warehouse managers, and dealership admins:

| Module | Who Uses It | Key Capabilities |
| :--- | :--- | :--- |
| **🧮 Estimate Builder** (`/estimate`) | Sales Staff, Admins | Vehicle-filtered accessory selection, color variants, live GST/fitment calculation, **list-view accessory photo previews**, WhatsApp summary, Print PDF, and **Share + Photos** |
| **📋 Customer Enquiries** (`/enquiries`, `/enquiry-review`) | Staff (`canViewEnquiries`), Super Admin | Lead tracking, follow-up scheduling, Call/WhatsApp/Print actions, **Share + Photos**, and **Bill & Deduct Stock** / **Revert Stock** |
| **📦 Stock & Transfers** (`/admin-stock`) | Warehouse (`canManageStock`), Admin, Super Admin | Live inventory valuation, low-stock alerts, Excel/CSV bulk import & export, **Inter-Branch & Inter-Dealer Stock Transfers** with remarks, **Physical Copy Proof photo attachment**, and printable **Transfer Challan** |
| **🛠️ Master Catalogs** (`/admin-accessories`, `/admin-vehicles`) | Admins, Super Admin | Add/edit accessories with **photo upload & full-screen preview**, pricing, fitment labor, GST %, and vehicle compatibility |
| **🛡️ Admin Console & Analytics** (`/admin`, `/admin-reports`, `/admin-users`, `/admin-branches`) | Admin, Super Admin | Role & granular permission management (`canManageStock`, `canViewEnquiries`, `canViewReports`, etc.), branch management, revenue analytics |
| **📱 Android APK Distribution** (`/download`) | Dealership Team | Direct Android `.apk` download page for showroom tablets and staff phones |

---

## 🔄 Working Pipelines (Current Build)

### 1. System Architecture & Data Flow
Currently, the **Expo Web/Mobile client** and **Next.js Admin** connect directly to **Supabase** (PostgreSQL + Realtime WebSockets) with `AsyncStorage` / `localStorage` offline caching in [`data/store.ts`](./data/store.ts). The **NestJS API** (`backend/`) is a separate PostgreSQL/TypeORM service with JWT + `RolesGuard` RBAC ready for unified API cutover.

```mermaid
flowchart LR
    subgraph Clients
        Web["Expo Web App<br/>(Nginx / Vercel / Cloud Run)"]
        APK["Android APK<br/>(EAS Build)"]
        AdminUI["Next.js Admin<br/>(/admin)"]
    end

    subgraph CloudData["Supabase Cloud"]
        PG[(PostgreSQL)]
        RT["Realtime Pub/Sub"]
    end

    subgraph OptionalAPI["NestJS API (/api/*)"]
        Nest["NestJS + JwtAuthGuard + RolesGuard"]
        NestPG[(PostgreSQL)]
    end

    Web <-->|HTTPS + Realtime| PG
    Web <--> RT
    APK <-->|HTTPS + Realtime| PG
    AdminUI <--> PG
    Nest <--> NestPG
```

### 2. Quotation, Photo Preview & Customer Share Pipeline
```mermaid
flowchart TD
    A["Admin uploads/pastes photo in /admin-accessories"] --> B["Compressed JPEG Data URI / URL saved in store.ts"]
    B --> C["Estimator (/estimate) displays 60x60 list thumbnail + tap-to-zoom modal"]
    C --> D{"Share with Customer"}
    D -->|WhatsApp| E["Text breakdown via wa.me"]
    D -->|Print PDF| F["generateQuotationHtml() with embedded accessory photos"]
    D -->|Share + Photos| G["shareQuotationWithPictures(): Mobile PDF share sheet / Web file share & download"]
```

### 3. Stock Inward, Transfer & Physical Proof Pipeline
```mermaid
flowchart TD
    Inward["Receive Stock / Excel Import"] -->|"Positive StockRecord (+qty)"| Total["Live Stock Totals per SKU"]
    Transfer["Stock Transfer (/admin-stock)"] --> Mode{"Transfer Module"}
    Mode -->|To Branch| Branch["Select Dealership Branch"]
    Mode -->|To External Dealer| Dealer["Enter External Dealer Name"]
    Branch & Dealer --> Details["Add Qty, Challan Ref, Remarks & Physical Copy Proof Photo"]
    Details -->|"Negative StockRecord (-qty, __TRANSFER__ metadata)"| Total
    Details --> Challan["Print Stock Transfer Challan (with Proof Image & 3 Signature Blocks)"]
```

### 4. Build & Deployment Pipelines
- **Web Production (`npm run build`):** Runs `expo export -p web` and copies `public/` assets (including `public/downloads/`) into `dist/`.
- **Docker / Cloud (`Dockerfile`, `backend/Dockerfile`, `admin/Dockerfile`):** Multi-stage Node 20 Alpine builds. The `app` container serves `dist/` via Nginx + `apk-proxy.mjs` on `$PORT`.
- **GCP Backup & Load Balancer ([`gcp/`](./gcp/README.md)):** Cloud Build compiles all 3 containers into Artifact Registry, deploys them to Cloud Run (`asia-south1`), and routes `/api/*`, `/admin*`, and `/*` through a Global External Application Load Balancer.
- **Android APK (`eas.json`):** `npx eas build -p android --profile preview` builds a standalone `.apk` for direct dealership distribution.

---

## 📁 Repository Structure

```text
├── app/                     # Expo Router screens (Estimate, Enquiries, Stock, Admin, Login, Download)
├── lib/                     # Shared UI, Theme, BottomBar, Navbar, QuotationPdf, StockTransferVoucher, accessoryImage
├── data/store.ts            # Unified data store (Supabase queries + offline localStorage/AsyncStorage cache)
├── admin/                   # Next.js administration dashboard (Dockerfile + App Router)
├── backend/                 # NestJS REST + Socket.IO API (JWT + RolesGuard + TypeORM)
├── gcp/                     # Google Cloud Run + Global Load Balancer deployment scripts
├── supabase/                # Staged security hardening SQL (security_hardening.sql)
├── supabase-schema.sql      # Core Supabase table definitions & Realtime setup
├── Dockerfile               # Expo web + Nginx + APK proxy container
├── docker-compose.yml       # Local / self-hosted multi-container orchestration
└── vercel.json              # Vercel multi-service routing (/api, /admin, /*)
```

---

## 🚀 Quick Start (Local Development)

### Prerequisites
- **Node.js 20+** and **npm** (`pnpm` for `admin/`)
- Supabase project URL & Anon Key (see `.env.example`)

### 1. Expo Web & Mobile App
```bash
npm ci
npm run web        # Start Expo web dev server
npm run android    # Launch on Android emulator/device
npm run build      # Export production web bundle to dist/
```

### 2. Next.js Admin Dashboard
```bash
cd admin
pnpm install --frozen-lockfile
pnpm run dev
```

### 3. NestJS Backend API
```bash
cd backend
npm ci
npm run start:dev
```

---

## 🔐 Security & Cutover Checklist

> **Important:** Live dealership staff rely on the active deployment. Run database/auth cutovers during a planned maintenance window:
1. **Environment Variables:** Set `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` (and `NEXT_PUBLIC_*` for `admin/`) in your hosting environment, then remove fallback keys from [`lib/supabase.ts`](./lib/supabase.ts).
2. **Apply Database Hardening:** Run [`supabase/security_hardening.sql`](./supabase/security_hardening.sql) in the Supabase SQL Editor to drop permissive beta policies, enable `pgcrypto`-hashed `authenticate_staff` RPC, and enforce role-scoped RLS.
3. **Backend Secrets:** Set a 32+ character `JWT_SECRET`, `DB_*` / `DATABASE_URL`, and `ALLOWED_ORIGINS` before running `backend/` in production.

---

## 🏢 Future Migration Tactics: Moving to a Physical / On-Premises Server

When migrating off cloud PaaS providers (Vercel / Supabase Cloud) onto a **dedicated physical dealership server** (Ubuntu/Debian Linux + Docker), follow this zero-downtime phased strategy:

### Phase 1 — Provision the Physical Host & Reverse Proxy
- **OS & Runtime:** Install Ubuntu Server LTS, Docker Engine, and Docker Compose plugin.
- **Reverse Proxy & TLS:** Run **Nginx** or **Caddy** on ports `80`/`443` in front of the containers to terminate SSL (Let's Encrypt or internal dealership CA) and route:
  - `/*` → `app` container (`:8080`)
  - `/admin*` → `admin` container (`:3001`)
  - `/api/*` → `backend` container (`:3000`)
- **LAN + VPN Access:** Expose internally on the showroom LAN or via WireGuard/Tailscale VPN for multi-branch access without opening raw database ports to the public internet.

### Phase 2 — Migrate Data from Supabase Cloud to Local PostgreSQL
1. **Export Schema & Data:**
   ```bash
   pg_dump "$SUPABASE_DB_URL" --no-owner --no-acl -F c -f autobahn_backup.dump
   ```
2. **Restore into Self-Hosted Postgres Container:**
   ```bash
   pg_restore -U postgres -d accessory_estimator -c --if-exists autobahn_backup.dump
   ```
3. **Consolidate Client Calls onto NestJS API (`backend/`):**
   - Point [`data/store.ts`](./data/store.ts) from direct Supabase REST calls to `EXPO_PUBLIC_API_URL` (`https://your-server/api`), using the NestJS `JwtAuthGuard` + `RolesGuard` endpoints already hardened in `backend/src/*`.
   - Use Socket.IO in `backend/` to replace Supabase Realtime subscriptions.

### Phase 3 — Offload Media & Physical Proofs to Local Object Storage
- Currently, accessory photos and stock transfer physical proofs are stored as compressed JPEG data URIs (or URLs) so they work anywhere with zero setup.
- On a physical server with thousands of high-res photos, deploy **MinIO** (S3-compatible Docker container) on local RAID storage and store `/media/accessories/...` and `/media/transfers/...` URLs instead of inline base64 strings.

### Phase 4 — Automated Backups, Monitoring & Cutover
- **Daily `pg_dump` + Media Sync:** Schedule a nightly cron job exporting PostgreSQL dumps + MinIO buckets to an external NAS or encrypted off-site cloud bucket.
- **Health Checks & Auto-Restart:** Configure `restart: unless-stopped` in [`docker-compose.production.yml`](./docker-compose.production.yml) and monitor `GET /api/health` with Uptime Kuma.
- **DNS Cutover:** Lower DNS TTL to `60s`, run a final `pg_dump`/`pg_restore` during off-hours, switch DNS A-record (or Load Balancer backend) to the physical server IP, and verify login, estimator, and stock transfer printing before retiring the cloud instance.
