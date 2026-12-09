#!/usr/bin/env bash
set -euo pipefail

# Required environment variables before running:
#   export PROJECT_ID="your-gcp-project-id"
#   export SUPABASE_URL="https://xxxx.supabase.co"
#   export SUPABASE_ANON_KEY="your-anon-key"
# Optional:
#   export REGION="asia-south1"                  # Mumbai
#   export BACKUP_DOMAIN="backup.yourdomain.com" # Enables Managed SSL + HTTPS

PROJECT_ID="${PROJECT_ID:?Set PROJECT_ID}"
REGION="${REGION:-asia-south1}"
REPO="autoestimator"
SUPABASE_URL="${SUPABASE_URL:-}"
SUPABASE_ANON_KEY="${SUPABASE_ANON_KEY:-}"
BACKUP_DOMAIN="${BACKUP_DOMAIN:-}"

gcloud config set project "$PROJECT_ID"

echo "1/6 Enabling GCP APIs..."
gcloud services enable \
  run.googleapis.com \
  compute.googleapis.com \
  artifactregistry.googleapis.com \
  cloudbuild.googleapis.com

echo "2/6 Creating Artifact Registry repo (if missing)..."
gcloud artifacts repositories describe "$REPO" --location="$REGION" >/dev/null 2>&1 || \
  gcloud artifacts repositories create "$REPO" \
    --repository-format=docker \
    --location="$REGION" \
    --description="Autoestimator backup containers"

echo "3/6 Building & deploying app, backend, and admin to Cloud Run..."
gcloud builds submit --config gcp/cloudbuild.yaml \
  --substitutions="_REGION=${REGION},_REPO=${REPO},_SUPABASE_URL=${SUPABASE_URL},_SUPABASE_ANON_KEY=${SUPABASE_ANON_KEY},SHORT_SHA=manual"

echo "4/6 Creating Serverless NEGs & Backend Services..."
for svc in app backend admin; do
  neg="autoestimator-${svc}-neg"
  bs="autoestimator-${svc}-bs"
  cr="autoestimator-${svc}"

  gcloud compute network-endpoint-groups describe "$neg" --region="$REGION" >/dev/null 2>&1 || \
    gcloud compute network-endpoint-groups create "$neg" \
      --region="$REGION" \
      --network-endpoint-type=serverless \
      --cloud-run-service="$cr"

  gcloud compute backend-services describe "$bs" --global >/dev/null 2>&1 || \
    gcloud compute backend-services create "$bs" \
      --global \
      --load-balancing-scheme=EXTERNAL_MANAGED

  gcloud compute backend-services add-backend "$bs" \
    --global \
    --network-endpoint-group="$neg" \
    --network-endpoint-group-region="$REGION" || true
done

echo "5/6 Creating URL Map (/api/* -> backend, /admin* -> admin, /* -> app)..."
gcloud compute url-maps describe autoestimator-url-map --global >/dev/null 2>&1 || \
  gcloud compute url-maps create autoestimator-url-map \
    --default-service=autoestimator-app-bs \
    --global

gcloud compute url-maps add-path-matcher autoestimator-url-map \
  --path-matcher-name=autoestimator-routes \
  --default-service=autoestimator-app-bs \
  --path-rules="/api/*=autoestimator-backend-bs,/admin=autoestimator-admin-bs,/admin/*=autoestimator-admin-bs" \
  --new-hosts="*" \
  --global || true

echo "6/6 Reserving Global Static IP & Forwarding Rules..."
gcloud compute addresses describe autoestimator-lb-ip --global >/dev/null 2>&1 || \
  gcloud compute addresses create autoestimator-lb-ip --ip-version=IPV4 --global

LB_IP=$(gcloud compute addresses describe autoestimator-lb-ip --global --format="value(address)")

gcloud compute target-http-proxies describe autoestimator-http-proxy --global >/dev/null 2>&1 || \
  gcloud compute target-http-proxies create autoestimator-http-proxy \
    --url-map=autoestimator-url-map \
    --global

gcloud compute forwarding-rules describe autoestimator-http-rule --global >/dev/null 2>&1 || \
  gcloud compute forwarding-rules create autoestimator-http-rule \
    --load-balancing-scheme=EXTERNAL_MANAGED \
    --network-tier=PREMIUM \
    --address=autoestimator-lb-ip \
    --global \
    --target-http-proxy=autoestimator-http-proxy \
    --ports=80

if [ -n "$BACKUP_DOMAIN" ]; then
  echo "Configuring Google-managed SSL for ${BACKUP_DOMAIN}..."
  gcloud compute ssl-certificates describe autoestimator-ssl --global >/dev/null 2>&1 || \
    gcloud compute ssl-certificates create autoestimator-ssl \
      --domains="$BACKUP_DOMAIN" \
      --global

  gcloud compute target-https-proxies describe autoestimator-https-proxy --global >/dev/null 2>&1 || \
    gcloud compute target-https-proxies create autoestimator-https-proxy \
      --url-map=autoestimator-url-map \
      --ssl-certificates=autoestimator-ssl \
      --global

  gcloud compute forwarding-rules describe autoestimator-https-rule --global >/dev/null 2>&1 || \
    gcloud compute forwarding-rules create autoestimator-https-rule \
      --load-balancing-scheme=EXTERNAL_MANAGED \
      --network-tier=PREMIUM \
      --address=autoestimator-lb-ip \
      --global \
      --target-https-proxy=autoestimator-https-proxy \
      --ports=443
fi

echo ""
echo "======================================================"
echo "GCP Backup Server + Load Balancer Ready!"
echo "Global Load Balancer IP: http://${LB_IP}"
if [ -n "$BACKUP_DOMAIN" ]; then
  echo "Point DNS A record for ${BACKUP_DOMAIN} -> ${LB_IP}"
  echo "HTTPS URL: https://${BACKUP_DOMAIN}"
fi
echo "======================================================"
