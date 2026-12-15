# Autoestimator — Rollback Guide (`ROLLBACK_GUIDE.md`)

## 1. Web Deployment Rollback (Vercel)
1. Open **Vercel Dashboard → `estimator-plus` → Deployments**.
2. Locate the last verified `Ready` Production deployment.
3. Click **⋯ → Promote to Production** for instant zero-build rollback.

## 2. Git Branch Rollback
```bash
git checkout main
git revert <bad-commit-sha>
git push origin main
```

## 3. Database Rollback
- Before applying `supabase/security_hardening.sql` or any migration, take a snapshot via `pg_dump` or Supabase Dashboard Backups.
- Additive migrations (`supabase/migrations/20261215_additive_schema_alignment.sql`) do not alter or drop existing columns, so existing clients remain compatible even if rolled back.

## 4. Android APK Rollback
- Re-host the previous verified `.apk` from Expo EAS (`npx eas build:list --platform android`) at `public/downloads/autobahn-mahindra.apk`.
