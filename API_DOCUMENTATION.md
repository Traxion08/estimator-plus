# Autoestimator — NestJS API Documentation (`API_DOCUMENTATION.md`)

Base Prefix: `/api` (`backend/src/main.ts`)

| Module | Endpoint | Auth / Roles | Purpose |
| :--- | :--- | :--- | :--- |
| **Health** | `GET /api/health` | Public | Checks PostgreSQL connectivity |
| **Auth** | `POST /api/auth/login` | Public | Issues JWT access token |
| **Users** | `GET /api/users/profile` | `JwtAuthGuard` | Current user profile |
| **Users** | `POST/GET/PUT/DELETE /api/users*` | `JwtAuthGuard`, `RolesGuard` (`super_admin` / `admin`) | Staff user management |
| **Vehicles** | `GET /api/vehicles*` | `JwtAuthGuard` | List/get vehicle models |
| **Vehicles** | `POST/PUT/DELETE /api/vehicles*` | `JwtAuthGuard`, `RolesGuard` (`super_admin`, `admin`) | Create/update/delete vehicles |
| **Accessories** | `GET /api/accessories*` | `JwtAuthGuard` | List/get accessories |
| **Accessories** | `POST/PUT/DELETE /api/accessories*` | `JwtAuthGuard`, `RolesGuard` (`super_admin`, `admin`) | Create/update/delete accessories |
| **Stock** | `GET /api/stock*` | `JwtAuthGuard` | List/get stock records |
| **Stock** | `POST/PUT/DELETE /api/stock*` | `JwtAuthGuard`, `RolesGuard` (`super_admin`, `admin`) | Mutate stock records |
| **Enquiries** | `POST/GET/PUT /api/enquiries*` | `JwtAuthGuard`, `RolesGuard` (`super_admin`, `admin`, `user`) | Create, filter, and update enquiries |
| **Download** | `GET /api/download*` | Public | Serves Android APK download endpoint |
