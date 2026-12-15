# Autoestimator — Refactoring Changelog (`REFACTORING_CHANGELOG.md`)

Branch: `feature/production-safe-refactoring`

---

## Stage 1 — Repository Audit & Documentation
- **Added** `AUDIT_REPORT.md` & `DEPENDENCY_AUDIT.md`.

## Stage 2 — Dependency & Code-Quality Cleanup
- **Verified & Retained** `uuid` in `backend/package.json` (used by `seed.ts` and `user.service.ts`).
- **Removed** stale root duplicate `autobahn-mahindra.apk` and `expo-log.txt`.
- **Added** `REFACTORING_CHANGELOG.md`.

## Stage 3 — Frontend Service Separation
- **Added** modular `services/` layer (`services/index.ts`, `auth/authService.ts`, `vehicles/vehicleService.ts`, `accessories/accessoryService.ts`, `enquiries/enquiryService.ts`, `inventory/inventoryService.ts`, `transfers/transferService.ts`, `reports/reportService.ts`) wrapping `data/store.ts` with full backward compatibility.

## Stage 4 — Estimation Engine Improvements
- **Added** `services/pricing/estimateCalculator.ts` implementing exact post-discount GST calculation, per-accessory GST rates, variant price support, and input clamping.
- **Added** `jest.config.js` & `services/pricing/estimateCalculator.spec.ts` (`5/5` tests passing).
- **Modified** `app/estimate.tsx` to use `calculateEstimate()`.

## Stage 5 — Inventory & Transaction Improvements
- **Added** `services/inventory/inventoryService.spec.ts` (`2/2` tests passing).
- **Modified** `app/admin-stock.tsx` to use `computeStockTotals()` and `validateStockTransfer()`.
- **Added** additive SQL migration `supabase/migrations/20261215_additive_schema_alignment.sql` (`user_presence`, `accessories.image_url`, `accessories.segment`, `stock_transfers`).

## Stage 6 — Backend Consolidation
- **Modified** `backend/src/enquiry/enquiry.controller.ts` to enforce `JwtAuthGuard` + `RolesGuard` with `@Roles('super_admin', 'admin', 'user')`.

## Stages 7–10 — Documentation Deliverables
- **Added** `SYSTEM_ARCHITECTURE.md`, `APPLICATION_WORKFLOW.md`, `ALGORITHM_DOCUMENTATION.md`, `DATABASE_DOCUMENTATION.md`, `DEPLOYMENT_GUIDE.md`, `ROLLBACK_GUIDE.md`, `API_DOCUMENTATION.md`.
