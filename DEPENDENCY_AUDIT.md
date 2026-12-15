# Autoestimator — Dependency & Unused Code Audit (`DEPENDENCY_AUDIT.md`)

**Branch:** `feature/production-safe-refactoring`  
**Audit Date:** 2026-12-15

---

## 1. Root Expo App (`package.json`)

| Package / File | Current Usage | Reason for Review / Removal | Dependencies Affected | Risk Level | Replacement / Action |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `@expo/ngrok` (`^4.1.3`) | Dev-only Expo tunnel | Keep in `devDependencies` (not bundled in prod) | None | Low | Retain in `devDependencies` |
| `expo-file-system` (`~57.0.6`) | Imported via `/legacy` in `app/admin-stock.tsx`, `lib/accessoryImage.ts` | Legacy import path | `admin-stock.tsx`, `accessoryImage.ts` | Low | Keep until Stage 8 Expo FS API migration |
| `autobahn-mahindra.apk` (repo root) | Unreferenced root binary | Duplicate of `public/downloads/autobahn-mahindra.apk` | None | Low | Verify & remove root duplicate in Stage 2 |
| `expo-log.txt` (repo root) | Local debug log | Stale log artifact | None | Low | Remove & add to `.gitignore` in Stage 2 |
| `deploy.bat`, `deploy.sh` | Legacy manual deploy scripts | Superseded by `vercel.json` & `gcp/` | None | Low | Document or archive in Stage 2 |

All other root dependencies (`expo`, `expo-router`, `react`, `react-native`, `react-native-web`, `@supabase/supabase-js`, `xlsx`, `expo-print`, `expo-sharing`, `expo-document-picker`, `expo-notifications`, `@react-native-async-storage/async-storage`, `@expo/vector-icons`, `expo-linking`, `expo-constants`, `expo-splash-screen`, `expo-status-bar`, `react-dom`, `react-native-safe-area-context`, `react-native-screens`) are **actively used** in `app/` and `lib/`.

---

## 2. Next.js Admin (`admin/package.json`)

| Package / File | Current Usage | Reason for Review / Removal | Dependencies Affected | Risk Level | Replacement / Action |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `next`, `react`, `react-dom`, `@supabase/supabase-js`, `recharts`, `lucide-react`, `clsx`, `xlsx` | Active in `admin/app/` & `admin/components/` | Duplicates `@supabase/supabase-js` & `xlsx` versions vs root (`2.45.4` vs `2.119.0`) | `admin/` | Medium | Keep `admin/` operational; align `@supabase/supabase-js` version when safe |

---

## 3. NestJS Backend (`backend/package.json`)

| Package / File | Current Usage | Reason for Review / Removal | Dependencies Affected | Risk Level | Replacement / Action |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `backend/vercel.json` | Standalone Vercel config inside `backend/` | Potentially superseded by root `vercel.json` multi-service config | Vercel backend deploy | Medium | Verify Vercel project settings before removing |
| `jest`, `@nestjs/testing`, `ts-jest` | Configured in `backend/package.json` | 0 `.spec.ts` test files exist | `npm test` | Low | Retain and add unit tests in Stages 4–6 |
| `uuid` (`^9.0.1`) | Check usage across `backend/src` | Node 20 `crypto.randomUUID()` is built in | `backend/src` | Low | Audit exact imports in Stage 2 before removal |

---

## 4. Duplicate Logic to Consolidate (Stage 3–6)

1. **Pricing & GST math:** Currently embedded directly inside `app/estimate.tsx`, `app/enquiry.tsx`, and `lib/QuotationPdf.ts` → consolidate into `services/pricing/estimateCalculator.ts`.
2. **Excel parsing:** Duplicated between `lib/excelInventory.ts` and `admin/lib/excelInventory.ts` + `admin/lib/csvParser.ts`.
3. **Backend domain logic:** `data/store.ts` (direct Supabase) vs `backend/src/*` (TypeORM) → consolidate incrementally behind documented NestJS endpoints in Stage 6.
