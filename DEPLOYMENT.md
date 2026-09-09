# Accessory Estimator - Production Deployment Guide

## Overview
This is a **production-ready** Accessory Estimator application stack:
- **Frontend**: React Native + Expo (Web/Mobile)
- **Backend**: NestJS REST API
- **Database**: PostgreSQL
- **Container Orchestration**: Docker Compose

## Prerequisites
- Docker & Docker Compose
- Node.js 20+ (for local development)
- Git

## Quick Start

### 1. Clone & Setup
```bash
git clone <your-repo>
cd accessory_estimator_mobile_super_admin
cp .env.example .env
```

### 2. Configure Environment
Edit `.env` with production values:
```bash
# Change these in production
JWT_SECRET=your-production-secret-key-min-32-chars
DB_PASSWORD=strong-database-password
API_URL=https://your-api-domain.com
```

### 3. Build & Run
```bash
docker compose build
docker compose up --pull always
```

Services will be available at:
- **Web UI**: http://localhost:8080
- **API**: http://localhost:3000
- **API Docs**: http://localhost:3000/api/docs (if Swagger enabled)

## Database
- **Host**: `postgres` (internal) or `localhost:5432` (external)
- **Database**: `accessory_estimator`
- **User**: From `.env` (`DB_USERNAME`)

Migrations run automatically on container start.

## Credentials
After seeding:
- **Super Admin**: `admin@accessory.local` / `Admin@123`
- **Sales User**: `sales@accessory.local` / `User@123`

## API Endpoints

### Authentication
```bash
POST /api/auth/login
{
  "email": "admin@accessory.local",
  "password": "Admin@123"
}
# Response: { access_token, user }
```

### Vehicles
```bash
GET /api/vehicles (requires JWT)
POST /api/vehicles (requires JWT)
GET /api/vehicles/:id (requires JWT)
PUT /api/vehicles/:id (requires JWT)
DELETE /api/vehicles/:id (requires JWT)
```

### Accessories
```bash
GET /api/accessories (requires JWT)
POST /api/accessories (requires JWT)
GET /api/accessories/:id (requires JWT)
PUT /api/accessories/:id (requires JWT)
DELETE /api/accessories/:id (requires JWT)
```

### Stock
```bash
GET /api/stock (requires JWT)
POST /api/stock (requires JWT)
GET /api/stock/:id (requires JWT)
GET /api/stock/accessory/:accessoryId (requires JWT)
```

### Enquiries
```bash
GET /api/enquiries (requires JWT)
POST /api/enquiries (requires JWT)
GET /api/enquiries/:id (requires JWT)
PUT /api/enquiries/:id (requires JWT)
```

### Users
```bash
GET /api/users (requires JWT + super_admin)
POST /api/users (requires JWT + super_admin)
GET /api/users/profile (requires JWT)
PUT /api/users/:id (requires JWT + super_admin)
DELETE /api/users/:id (requires JWT + super_admin)
```

## Production Checklist

- [ ] Update `.env` with production secrets
- [ ] Use strong passwords for database
- [ ] Enable HTTPS/SSL on reverse proxy
- [ ] Set `NODE_ENV=production`
- [ ] Configure allowed CORS origins
- [ ] Enable rate limiting on API
- [ ] Setup log aggregation
- [ ] Configure automated backups for PostgreSQL
- [ ] Monitor container health
- [ ] Setup CI/CD pipeline
- [ ] Use secrets management (Vault, AWS Secrets Manager)
- [ ] Enable database query logging in production mode
- [ ] Setup Grafana/Prometheus for monitoring

## Scaling
- **Stateless API**: Scale horizontally (add more API replicas)
- **Database**: Use managed PostgreSQL (AWS RDS, Azure Database)
- **Frontend**: Static assets served via CDN (Cloudflare, S3 + CloudFront)
- **Load Balancer**: Use Nginx/HAProxy in front of API replicas

## Troubleshooting

### Database connection fails
```bash
docker compose logs postgres
# Check DB_HOST, DB_PORT, credentials in .env
```

### API won't start
```bash
docker compose logs api
# Check JWT_SECRET, database connectivity
```

### Frontend won't load
```bash
docker compose logs web
# Check API_URL, CORS configuration
```

### Rebuild from scratch
```bash
docker compose down -v
docker compose up --pull always --build
```

## Backup & Recovery

### Backup database
```bash
docker compose exec postgres pg_dump -U $DB_USERNAME $DB_DATABASE > backup.sql
```

### Restore database
```bash
docker compose exec -T postgres psql -U $DB_USERNAME $DB_DATABASE < backup.sql
```

## Security Notes
- ✓ Passwords hashed with bcryptjs
- ✓ JWT tokens for API authentication
- ✓ Role-based access control (RBAC)
- ✓ Database credentials in `.env` (not in images)
- ⚠ **TODO**: Add rate limiting
- ⚠ **TODO**: Implement audit logging
- ⚠ **TODO**: Add request validation middleware

## Next Steps
1. Deploy to Docker Swarm, Kubernetes, or cloud platform
2. Setup CI/CD (GitHub Actions, GitLab CI, Jenkins)
3. Configure monitoring (Prometheus, Grafana, DataDog)
4. Implement email notifications for follow-ups
5. Add PDF generation for quotations
6. Integrate payment gateway

## Support
For issues or questions, refer to:
- NestJS Docs: https://docs.nestjs.com
- Expo Docs: https://docs.expo.dev
- TypeORM Docs: https://typeorm.io
