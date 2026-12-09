# GCP Backup Server & Global Load Balancer Setup

This folder deploys a full backup mirror of **Autoestimator** (`app`, `backend`, and `admin`) on **Google Cloud Run** behind a **Global External Application Load Balancer** using the existing Dockerfiles.

## Architecture
- **Cloud Run (`asia-south1` Mumbai):**
  - `autoestimator-app` (Expo web + nginx + APK proxy)
  - `autoestimator-backend` (NestJS `/api/*`)
  - `autoestimator-admin` (Next.js `/admin*`)
- **Global External Application Load Balancer:**
  - Single static global IP (`autoestimator-lb-ip`)
  - Path routing matching `vercel.json`:
    - `/api/*` → `autoestimator-backend`
    - `/admin` & `/admin/*` → `autoestimator-admin`
    - `/*` → `autoestimator-app`
  - Auto-scaling from `0` (near-zero idle cost) up to `5` instances under traffic spikes
  - Optional Google-managed HTTPS SSL certificate via `BACKUP_DOMAIN`

## Quick Deploy (via Google Cloud Shell — no local install required)
1. Open [Google Cloud Shell](https://shell.cloud.google.com/) and select your billing-enabled GCP project.
2. Clone your repo:
   ```bash
   git clone https://github.com/Traxion08/estimator-plus.git
   cd estimator-plus
   ```
3. Set your environment variables and run the setup script:
   ```bash
   export PROJECT_ID="your-gcp-project-id"
   export SUPABASE_URL="your-supabase-url"
   export SUPABASE_ANON_KEY="your-supabase-anon-key"
   # Optional custom domain for HTTPS:
   # export BACKUP_DOMAIN="backup.yourdomain.com"

   chmod +x gcp/setup-gcp-lb.sh
   ./gcp/setup-gcp-lb.sh
   ```

## Backend Runtime Env Vars (Important)
After the first deploy, set your NestJS backend secrets (`DB_HOST`, `DB_USERNAME`, `DB_PASSWORD`, `DB_DATABASE`, `JWT_SECRET`, `ALLOWED_ORIGINS`) on the `autoestimator-backend` Cloud Run service in **Cloud Run → `autoestimator-backend` → Edit & Deploy New Revision → Variables & Secrets** (or via Secret Manager).
