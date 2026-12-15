# Autoestimator — Deployment Guide (`DEPLOYMENT_GUIDE.md`)

## 1. Branch & Preview Workflow
1. Develop and test exclusively on `feature/production-safe-refactoring`.
2. Verify locally:
   - `.\backend\node_modules\.bin\jest --config jest.config.js`
   - `npx tsc --noEmit`
   - `npm run build` (Expo web bundle to `dist/`)
   - `cd backend && npm run build`
3. Deploy preview to Vercel (or test `dist/` locally on `http://localhost:4173`).
4. Run staging SQL migrations (`supabase/migrations/20261215_additive_schema_alignment.sql`, then `supabase/security_hardening.sql`) on a **staging Supabase project** first.
5. Merge to `main` only after UAT sign-off and explicit approval.

## 2. Vercel Container Registry Note
- If Vercel `estimator-plus` rejects container image pushes (`denied: repository has reached the maximum allowed number of images`), prune old images under **Vercel Dashboard → `estimator-plus` → Sandboxes → Container Registry** or switch `app` in `vercel.json` to static `dist/` output.

## 3. Android APK Release
```powershell
npx eas build -p android --profile preview
```
Download the generated `.apk` and update `public/downloads/autobahn-mahindra.apk`.
