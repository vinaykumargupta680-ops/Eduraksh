# Eduraksh Backend API (Node.js + Express + MongoDB Atlas)

Backend server for the **Eduraksh – APAAR ID Academic Verification Platform**, compatible with `client/src/api/client.js`.

> **Hackathon Prototype Disclaimer:** APAAR verification statuses and workflows are **DEMO / SIMULATED**. This system does not connect to official government APAAR/ABC APIs.

---

## Step-by-Step Setup Guide (Beginner Friendly)

### Step 1: Create a Free MongoDB Atlas Database
1. Go to [https://cloud.mongodb.com/](https://cloud.mongodb.com/) and sign in (or create a free account).
2. Create a free **M0** Cluster.
3. In the left sidebar, open **Database Access** → click **Add New Database User**:
   - Enter a **Username** (example: `eduraksh_user`) and a **Password** (avoid special characters like `@` or `:` so you don't need URL encoding).
   - Select **Read and write to any database** and save.
4. In the left sidebar, open **Network Access** → click **Add IP Address** → click **Allow Access from Anywhere** (`0.0.0.0/0`) → **Confirm**.
5. Go back to **Database** → click **Connect** on your cluster → choose **Drivers (Node.js)** → copy the connection string.

### Step 2: Configure Environment Variables (`server/.env`)
1. Copy `.env.example` to `.env` inside `server/` (if `.env` doesn't exist yet):
   ```bash
   cd server
   cp .env.example .env
   ```
2. Open `server/.env` and replace `MONGODB_URI` with your real connection string from Step 1 (make sure `/eduraksh` is right before `?`):
   ```env
   PORT=5000
   MONGODB_URI=mongodb+srv://eduraksh_user:YOUR_PASSWORD@cluster0.xxxxx.mongodb.net/eduraksh?retryWrites=true&w=majority
   JWT_SECRET=eduraksh-local-dev-jwt-secret-2026
   JWT_EXPIRES_IN=12h
   CLIENT_ORIGIN=http://localhost:5173
   ```

### Step 3: Install Packages & Seed Demo Data
```bash
cd server
npm install
npm run seed
```
*(Note: When you start the server with `npm run dev`, it also automatically seeds fictional demo data if the database is empty.)*

### Step 4: Start the Backend Server
```bash
npm run dev
```
Open [http://localhost:5000/health](http://localhost:5000/health) in your browser. You should see:
```json
{ "ok": true, "service": "eduraksh-api", "database": "connected" }
```

### Step 5: Connect the Frontend (`client/.env`)
1. Open `client/.env` and set:
   ```env
   VITE_API_URL=http://localhost:5000
   VITE_USE_API=true
   ```
2. Start the frontend in a second terminal:
   ```bash
   cd client
   npm install
   npm run dev
   ```
3. Open [http://localhost:5173/](http://localhost:5173/) in your browser.

---

## Demo Test Credentials (Password for all: `demo123`)

| Role | Email | Password | Dashboard |
| --- | --- | --- | --- |
| College / Institute (Approved) | `institute@eduraksh.edu.in` | `demo123` | `/institute/dashboard` |
| College / Institute (Pending) | `pending@eduraksh.edu.in` | `demo123` | `/institute/dashboard` |
| Student | `aarav.sharma@eduraksh.edu.in` | `demo123` | `/student/dashboard` |
| Platform / AICTE Admin | `admin@eduraksh.edu.in` | `demo123` | `/admin/dashboard` |

---

## Main API Endpoints

- **Health & Demo**: `GET /health`, `POST /demo/reset`
- **Auth**: `POST /auth/login`, `POST /auth/register`, `GET /auth/me`, `POST /auth/change-password`
- **College / Institute**: `GET /institute/dashboard`, `POST /institutes/:instituteId/departments`, `PATCH /institutes/:instituteId/profile`, `POST /institutes/:instituteId/notices`, `POST /institutes/:instituteId/verification-requests`
- **Students & Vault**: `POST /students`, `POST /students/bulk`, `GET /students/:id`, `POST /students/:id/records`, `PATCH /students/:id/consent`, `PATCH /students/:id/profile`, `POST /students/:id/apaar-verify`, `PATCH /students/:id/apaar-verify`, `POST /students/:id/documents`, `PUT /students/:id/documents/:docId`, `GET /students/:id/documents/:docId/file`, `DELETE /students/:id/documents/:docId`, `PATCH /students/:id/requests/:requestId`, `PATCH /students/:id/notifications/read-all`, `PATCH /students/:id/notifications/:notificationId`, `PATCH /students/:id/2fa`
- **QR Verification**: `POST /verify/generate`, `GET /verify/:token` (public)
- **Admin Oversight**: `GET /admin/dashboard`, `PATCH /admin/users/:userId/toggle`, `POST /admin/institutions`, `PATCH /admin/institutions/:instituteId`, `POST /admin/students/:studentId/access-log`, `PATCH /admin/students/:studentId/duplicate`, `PATCH /admin/students/:studentId/status`, `PATCH /admin/verification/:studentId`, `PATCH /admin/documents/:studentId/:docId`, `POST /admin/announcements`, `POST /admin/roles/assign`, `POST /admin/exports/log`
