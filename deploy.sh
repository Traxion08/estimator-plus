#!/bin/bash
set -e

echo "🚀 Starting Accessory Estimator Production Deployment"
echo "================================================"

# Check if .env exists
if [ ! -f .env ]; then
    echo "❌ .env file not found. Creating from .env.example..."
    cp .env.example .env
    echo "⚠️  Please update .env with production values"
    exit 1
fi

# Validate required variables
required_vars=("JWT_SECRET" "DB_PASSWORD" "API_URL")
for var in "${required_vars[@]}"; do
    if ! grep -q "^$var=" .env || grep "^$var=$" .env; then
        echo "❌ $var is not set in .env"
        exit 1
    fi
done

echo "✓ Configuration validated"
echo ""

# Build and start services
echo "📦 Building and starting services..."
docker compose -f docker-compose.production.yml build --no-cache
docker compose -f docker-compose.production.yml up -d

echo ""
echo "✓ Services started successfully"
echo ""

# Wait for database
echo "⏳ Waiting for database to be ready..."
for i in {1..30}; do
    if docker compose -f docker-compose.production.yml exec -T postgres pg_isready -U $(grep DB_USERNAME .env | cut -d '=' -f2); then
        echo "✓ Database is ready"
        break
    fi
    echo -n "."
    sleep 1
done

# Run migrations
echo ""
echo "🔄 Running migrations..."
docker compose -f docker-compose.production.yml exec -T api npm run typeorm:migration:run || true

# Seed database (first run only)
echo "🌱 Seeding database..."
docker compose -f docker-compose.production.yml exec -T api node dist/seeds/seed.js || true

echo ""
echo "✅ Deployment complete!"
echo ""
echo "📍 Service URLs:"
echo "   Web UI: http://localhost:8080"
echo "   API: http://localhost:3000"
echo "   Health: http://localhost:3000/health"
echo ""
echo "👤 Default Credentials:"
echo "   Email: admin@accessory.local"
echo "   Password: Admin@123"
echo ""
echo "📋 For logs: docker compose -f docker-compose.production.yml logs -f"
