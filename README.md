<<<<<<< HEAD
# Backend — Complete Documentation
=======
# Backend - Complete Documentation 
>>>>>>> 176cbb22f841b5c06c93bba79377aca8c0cc0d55

## 📋 Table of Contents

1. [Project Overview](#project-overview)
2. [Tech Stack](#tech-stack)
3. [Installation & Setup](#installation--setup)
4. [Environment Variables](#environment-variables)
5. [Docker](#docker)
6. [Database Schema](#database-schema)
7. [Authentication](#authentication)
8. [Validation & Error Format](#validation--error-format)
9. [Rate Limiting](#rate-limiting)
10. [API Reference](#api-reference)
11. [Swagger UI](#swagger-ui)
12. [NPM Scripts](#npm-scripts)
13. [Project Structure](#project-structure)

---

## 🎯 Project Overview

A **User Authentication, Team Management & Data Analysis** backend built with Node.js and Express. It handles:

- User registration, email verification, JWT authentication
- Team creation and role-based access control
- File uploads and tabular data analysis pipeline
- AI-powered chat with dataset context
- Real-time notification delivery (in-app, email, push)

---

## 🛠️ Tech Stack

| Layer | Technology |
|---|---|
| Runtime | Node.js (v18+ recommended) |
| Framework | Express 5.1.0 |
| Database | PostgreSQL 15 |
| ORM | Sequelize 6.37.7 |
| Validation | Zod 4.3.6 |
| Authentication | JWT (jsonwebtoken 9.0.2) — Bearer-only on protected routes |
| File Uploads | Multer 2.0.2 (10 MB limit) |
| Email | Nodemailer 7.0.5 + EJS templates |
| API Docs | swagger-jsdoc 6.2.8 + swagger-ui-express 5.0.1 (47 paths) |
| Security | Helmet 8.1.0, express-rate-limit 7.5.1, CORS |
| Containerisation | Docker Compose (postgres:15, pgAdmin 4) |

---

## 🚀 Installation & Setup

### Prerequisites

- Node.js v18+
- Docker & Docker Compose (for the database)
- npm

### Steps

```bash
# 1. Clone and install dependencies
git clone <repo-url>
cd backend-core
npm install

# 2. Create the environment file (see Environment Variables below)
cp .env.example .env   # then edit .env

# 3. Start the Postgres container
docker compose up -d

# 4. Seed roles and permissions
npm run seed

# 5. Start the development server
npm start
```

Server listens on `http://localhost:3001` (or the port set in `.env`).

---

## ⚙️ Environment Variables

Create a `.env` file in the project root with the following keys:

```env
# Database — must match docker-compose.yml
DB_STRING=postgres://testuser:testpass@localhost:5433/testdb

# JSON Web Token
JWT_SECRET=your_super_secret_key

# Public URL of this API (used in email links)
URL=http://localhost:3001

# Frontend origin (used for CORS + password-reset redirect)
FRONTEND_URL=http://localhost:3000

# Nodemailer / SMTP
EMAIL_USER=your_email@gmail.com
EMAIL_PASSWORD=your_app_password

# Optional
NODE_ENV=development
PORT=3001
```

> **Note:** The Docker Compose database listens on host port **5433** (mapped to container port 5432).

---

## 🐳 Docker

The `docker-compose.yml` spins up two services:

| Service | Image | Host Port | Credentials |
|---|---|---|---|
| PostgreSQL 15 | `postgres:15` | **5433** | `testuser` / `testpass` / db `testdb` |
| pgAdmin 4 | `dpage/pgadmin4:latest` | **5050** | `admin@admin.com` / `admin123` |

```bash
docker compose up -d      # start
docker compose down       # stop (data persisted in Docker volumes)
docker compose down -v    # stop and wipe volumes
```

After starting pgAdmin at `http://localhost:5050`, add a new server:
- Host: `postgres` (the service name)
- Port: `5432`
- Username / Password: `testuser` / `testpass`

---

## 🗄️ Database Schema

### Users
| Column | Type | Notes |
|---|---|---|
| `id` | UUID PK | auto-generated |
| `name` | VARCHAR | |
| `email` | VARCHAR UNIQUE | |
| `password` | VARCHAR | bcrypt hashed |
| `isVerified` | BOOLEAN | default `false` |
| `role` | ENUM | `'Admin'`, `'User'` |
| `created_at` / `updated_at` | TIMESTAMP | |

### Teams
| Column | Type | Notes |
|---|---|---|
| `team_id` | INTEGER PK | auto-increment |
| `name` | VARCHAR | |
| `description` | TEXT | |
| `created_at` | TIMESTAMP | |

### TeamMembers
| Column | Type | Notes |
|---|---|---|
| `team_id` | INTEGER PK FK | → teams |
| `user_id` | UUID PK FK | → users |
| `role_id` | INTEGER FK | → roles |

### Roles / Permissions
Standard RBAC: `roles(role_id, name)` linked to `permissions(perm_id, name)` via `role_permissions`.

### Files
| Column | Type | Notes |
|---|---|---|
| `id` | UUID PK | |
| `userId` | UUID FK | → users |
| `originalFilename` | VARCHAR | |
| `storagePath` | VARCHAR | |
| `mimetype` | VARCHAR | |
| `sizeInBytes` | INTEGER | |
| `status` | VARCHAR | |

### AnalysisResults
| Column | Type | Notes |
|---|---|---|
| `id` | UUID PK | |
| `fileId` | UUID FK | → files |
| `metadata` | JSONB | |
| `summaryStatistics` | JSONB | |
| `missingValues` | JSONB | |
| `uniqueValues` | JSONB | |
| `status` | VARCHAR | `PENDING`, `COMPLETED`, `FAILED` |

### Notifications
| Column | Type | Notes |
|---|---|---|
| `id` | UUID PK | |
| `user_id` | UUID FK | → users |
| `type` | VARCHAR(50) | |
| `data` | JSONB | |
| `read_at` | TIMESTAMP | nullable |
| `delivery_meta` | JSONB | |

---

## 🔐 Authentication

All protected routes require a **Bearer token** in the `Authorization` header:

```
Authorization: Bearer <jwt_token>
```

**Token lifecycle:**

| Flow | How the token is passed |
|---|---|
| Protected API calls | `Authorization: Bearer <token>` header |
| Email verification link | URL path param — `GET /auth/verify-email/:token` |
| Password reset link | URL path param — `GET /auth/reset-password/:token` → `POST /auth/change-password/:token` |

The `x-auth-token` header is **not** supported.

**Roles:** `Admin` can manage users, roles, and permissions. `User` has standard access.

---

## ✅ Validation & Error Format

All request bodies are validated with **Zod**. Payloads are capped at **100 KB**.

A validation failure returns HTTP **400** with:

```json
{
  "status": "fail",
  "errors": [
    { "field": "email", "message": "Invalid email address" }
  ]
}
```

---

## 🚦 Rate Limiting

Rate limiters are applied on sensitive auth endpoints to prevent brute-force attacks:

| Endpoint group | Window | Max requests |
|---|---|---|
| Sign-in | 15 min | 10 |
| Sign-up | 1 hour | 5 |
| Forget password | 1 hour | 5 |
| Token actions (verify / reset) | 15 min | 10 |

---

## 📡 API Reference

All routes are prefixed with `/api/v1`. Authentication column: 🔒 = Bearer token required.

### Auth

| Method | Path | Auth | Description |
|---|---|---|---|
| `POST` | `/auth/signup` | | Register a new user |
| `POST` | `/auth/signin` | | Sign in, returns JWT |
| `GET` | `/auth/verify-email/:token` | | Verify email via link |
| `POST` | `/auth/forget-password` | | Send password-reset email |
| `GET` | `/auth/reset-password/:token` | | Render reset-password form |
| `POST` | `/auth/change-password/:token` | | Submit new password |
| `GET` | `/auth/me` | 🔒 | Get current user info |

**Sign-up body:**
```json
{ "name": "Jane Doe", "email": "jane@example.com", "password": "Secret123!" }
```

**Sign-in response:**
```json
{ "status": "success", "token": "<jwt>", "user": { "id": "...", "name": "...", "email": "...", "role": "User" } }
```

---

### Users

| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/user` | 🔒 | List users (paginated: `?limit=&offset=`) |
| `GET` | `/user/:id` | 🔒 | Get user by ID |
| `PUT` | `/user/:id` | 🔒 | Update user name |
| `DELETE` | `/user/:id` | 🔒 | Delete user |

`PUT /user/:id` body:
```json
{ "name": "Updated Name" }
```

---

### Profile

| Method | Path | Auth | Description |
|---|---|---|---|
| `POST` | `/profile` | 🔒 | Create profile |
| `GET` | `/profile/me` | 🔒 | Get own profile |
| `GET` | `/profile/:id` | 🔒 | Get profile by user ID |
| `POST` | `/profile/:id` | 🔒 | Update profile fields |
| `DELETE` | `/profile/:id` | 🔒 | Delete profile |
| `PUT` | `/profile/:id/password` | 🔒 | Change password |
| `POST` | `/profile/:id/profile-picture` | 🔒 | Upload profile picture |

---

### Teams

| Method | Path | Auth | Description |
|---|---|---|---|
| `POST` | `/team` | 🔒 | Create a team |
| `GET` | `/team` | 🔒 | List all teams |
| `GET` | `/team/:team_id` | 🔒 | Get team details |
| `PUT` | `/team/:team_id` | 🔒 | Update team |
| `DELETE` | `/team/:team_id` | 🔒 | Delete team |
| `POST` | `/team/:team_id/members` | 🔒 | Add member (body: `{ email, roleName }`) |
| `GET` | `/team/:team_id/members` | 🔒 | List members |
| `PUT` | `/team/:team_id/members/:user_id/role` | 🔒 | Update member role (body: `{ role_id }`) |
| `DELETE` | `/team/:team_id/members/:user_id` | 🔒 | Remove member |

---

### Roles

| Method | Path | Auth | Description |
|---|---|---|---|
| `POST` | `/role` | 🔒 | Create role |
| `GET` | `/role` | 🔒 | List roles |
| `GET` | `/role/:role_id` | 🔒 | Get role |
| `PUT` | `/role/:role_id` | 🔒 | Update role |
| `DELETE` | `/role/:role_id` | 🔒 | Delete role |
| `POST` | `/role/:role_id/permissions` | 🔒 | Assign one permission (body: `{ perm_id }`) |
| `POST` | `/role/:role_id/permissions/bulk` | 🔒 | Assign multiple (body: `{ perm_ids: [int] }`) |
| `DELETE` | `/role/:role_id/permissions/:perm_id` | 🔒 | Remove permission |

---

### Permissions

| Method | Path | Auth | Description |
|---|---|---|---|
| `POST` | `/permission` | 🔒 | Create permission |
| `GET` | `/permission/:perm_id` | 🔒 | Get permission |
| `PUT` | `/permission/:perm_id` | 🔒 | Update permission |
| `DELETE` | `/permission/:perm_id` | 🔒 | Delete permission |

---

### Files

| Method | Path | Auth | Description |
|---|---|---|---|
| `POST` | `/file/upload` | 🔒 | Upload a file (multipart/form-data, field `file`, max 10 MB) |
| `GET` | `/file` | 🔒 | List own files |

---

### Data Processing

| Method | Path | Auth | Description |
|---|---|---|---|
| `POST` | `/process/:fileId/analyze` | 🔒 | Analyze file (statistics, missing values) |
| `POST` | `/process/:fileId/normalize-columns` | 🔒 | Normalize columns (body: `{ column, strategy }`) |
| `POST` | `/process/:fileId/handle-missing` | 🔒 | Handle missing values |
| `POST` | `/process/:fileId/rollback` | 🔒 | Roll back last transformation |

---

### Chat

| Method | Path | Auth | Description |
|---|---|---|---|
| `POST` | `/chat/sessions` | 🔒 | Create session (body: `{ title?, fileId? }`) |
| `GET` | `/chat/sessions` | 🔒 | List sessions |
| `GET` | `/chat/sessions/:sessionId` | 🔒 | Get session |
| `DELETE` | `/chat/sessions/:sessionId` | 🔒 | Delete session |
| `POST` | `/chat` | 🔒 | Send message (body: `{ message, fileId?, sessionId? }`) |
| `GET` | `/chat/preview/:fileId` | 🔒 | Preview file data for chat |
| `GET` | `/chat/preview/lakehouse/:jobId` | 🔒 | Preview lakehouse job result |

---

### Notifications

| Method | Path | Auth | Description |
|---|---|---|---|
| `POST` | `/notifications` | 🔒 | Create notification |
| `GET` | `/notifications` | 🔒 | List notifications |
| `GET` | `/notifications/unread/count` | 🔒 | Count of unread |
| `GET` | `/notifications/unread` | 🔒 | Unread notifications |
| `GET` | `/notifications/type/:type` | 🔒 | Filter by type |
| `PUT` | `/notifications/read/all` | 🔒 | Mark all as read |
| `PUT` | `/notifications/read/multiple` | 🔒 | Mark multiple as read |
| `POST` | `/notifications/cleanup` | 🔒 | Delete old notifications (body: `{ days }`) |
| `GET` | `/notifications/:id` | 🔒 | Get notification |
| `DELETE` | `/notifications/:id` | 🔒 | Delete notification |
| `PUT` | `/notifications/:id/read` | 🔒 | Mark one as read |
| `PATCH` | `/notifications/:id/delivery` | 🔒 | Update delivery metadata |

---

## 📖 Swagger UI

Interactive API documentation is available at:

```
http://localhost:3001/api-docs
```

The spec covers all **47 paths** across 10 modules. Click **Authorize** and enter your Bearer token to test protected endpoints directly in the browser.

---

## 📦 NPM Scripts

| Script | Command | Description |
|---|---|---|
| `start` | `nodemon src/index.js` | Start dev server with auto-reload |
| `seed` | `node src/seeds/seedRolesPermissions.js` | Seed roles & permissions |
| `check:associations` | `node src/seeds/checkAssociations.js` | Verify model associations |
| `audit:security` | `node scripts/security/run-security-audit.js` | Run OWASP security audit |
| `audit:security:validate` | `…validate-report.js --run-audit --write-summary` | Audit + write compliance summary |
| `test:setup` | `node scripts/setup-test-data.js` | Create test data in DB |
| `test:analyze` | `node scripts/run-analyze.js` | Test file analysis pipeline |
| `test:normalize` | `node scripts/run-normalize.js` | Test column normalization |
| `test:handle-missing` | `node scripts/run-handle-missing.js` | Test missing-value handling |
| `test:rollback` | `node scripts/run-rollback.js` | Test rollback |
| `test:process:all` | `node scripts/run-all-process-tests.js` | Run full process test suite |

---

## 🗂️ Project Structure

```
backend-core/
├── docker-compose.yml
├── package.json
├── src/
│   ├── index.js                     # Entry point (starts server)
│   ├── app.js                       # Express app bootstrap, middleware stack
│   ├── api/
│   │   ├── auth/                    # Registration, login, email verify, password reset
│   │   ├── chat/                    # AI chat sessions + dataset preview
│   │   ├── file/                    # File upload & listing
│   │   ├── notification/            # CRUD + delivery tracking for notifications
│   │   ├── permission/              # Permission management
│   │   ├── process/                 # Data analysis pipeline (analyze, normalize, rollback)
│   │   ├── profile/                 # User profiles & profile pictures
│   │   ├── role/                    # Role management + permission assignment
│   │   ├── team/                    # Team CRUD + member management
│   │   └── user/                    # User CRUD with pagination
│   ├── config/
│   │   ├── database.js              # Sequelize connection
│   │   └── swagger.js               # OpenAPI 3.0 spec (swagger-jsdoc)
│   ├── db/
│   │   └── index.js                 # Model loader
│   ├── middlewares/
│   │   ├── auth.middleware.js       # validateAuth (Bearer-only) + restrictTo RBAC
│   │   ├── validate.js              # Zod request validation middleware
│   │   ├── auth-rate-limit.middleware.js
│   │   ├── error.handler.js
│   │   ├── role.middleware.js
│   │   ├── teamPermission.middleware.js
│   │   └── upload.middleware.js     # Multer config (10 MB limit)
│   ├── seeds/
│   │   └── seedRolesPermissions.js  # Initial roles & permissions
│   ├── templates/email/             # EJS email templates
│   └── utils/
│       ├── ApiResponse.js
│       ├── bcrypt.js
│       ├── mailer.js
│       └── dataframe-wrapper.js
├── scripts/
│   ├── run-*.js                     # Process pipeline test runners
│   └── security/                   # OWASP audit tooling
├── specs/                           # Feature specs, audit plans, task lists
├── postman/                         # Postman collection + environment
└── reports/security/                # Generated security audit reports
```
