# Autoestimator — System Architecture (`SYSTEM_ARCHITECTURE.md`)

## 1. Current Production Architecture
- **Expo Client (`app/`, `lib/`, `services/`, `data/`):** React Native + Expo Router (`SDK 57`) compiled for Web (`dist/` via Nginx + `apk-proxy.mjs`) and Android APK (`eas.json`). Connects directly to Supabase Cloud (PostgreSQL + Realtime WebSockets) with offline caching in `localStorage` / `AsyncStorage`.
- **Next.js Admin (`admin/`):** Next.js 14 App Router dashboard (`/admin*`) connecting directly to Supabase.
- **NestJS API (`backend/`):** Modular REST + Socket.IO API (`AuthModule`, `UserModule`, `VehicleModule`, `AccessoryModule`, `StockModule`, `EnquiryModule`, `EventsModule`, `HealthController`, `DownloadController`) protected by `JwtAuthGuard` + `RolesGuard`. Currently standalone; ready for incremental client cutover.

## 2. Recommended Target Architecture (Incremental Cutover)
1. **Frontend Services (`services/`):** All screens call typed domain services (`services/pricing`, `services/inventory`, `services/enquiries`, etc.) instead of inline calculations or direct Supabase calls.
2. **Backend Consolidation (`backend/`):** Authoritative pricing, stock validation, and transfer transactions execute server-side in NestJS with PostgreSQL transactions.
3. **Database Security (`supabase/security_hardening.sql` + `supabase/migrations/`):** Replace permissive beta RLS with role-scoped RLS and `pgcrypto` / Supabase Auth JWT verification.
4. **Media Storage:** Move accessory photos and physical transfer proof images from inline base64 data URIs to Supabase Storage (or MinIO on physical servers).
