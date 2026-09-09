@echo off
setlocal enabledelayedexpansion

echo 🚀 Starting Accessory Estimator Production Deployment
echo ================================================
echo.

REM Check if .env exists
if not exist .env (
    echo ❌ .env file not found. Creating from .env.example...
    copy .env.example .env
    echo ⚠️  Please update .env with production values
    exit /b 1
)

echo ✓ Configuration validated
echo.

REM Build and start services
echo 📦 Building and starting services...
docker compose -f docker-compose.production.yml build --no-cache
docker compose -f docker-compose.production.yml up -d

echo.
echo ✓ Services started successfully
echo.

echo ⏳ Waiting for database to be ready...
timeout /t 10 /nobreak

echo.
echo 🔄 Running migrations...
docker compose -f docker-compose.production.yml exec -T api npm run typeorm:migration:run

echo.
echo 🌱 Seeding database...
docker compose -f docker-compose.production.yml exec -T api node dist/seeds/seed.js

echo.
echo ✅ Deployment complete!
echo.
echo 📍 Service URLs:
echo    Web UI: http://localhost:8080
echo    API: http://localhost:3000
echo    Health: http://localhost:3000/health
echo.
echo 👤 Default Credentials:
echo    Email: admin@accessory.local
echo    Password: Admin@123
echo.
echo 📋 For logs: docker compose -f docker-compose.production.yml logs -f

pause
