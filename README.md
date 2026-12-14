# Eduraksh — APAAR ID Academic Verification Platform

Full-stack platform (React 19 + Vite + Tailwind CSS v4 frontend and Node.js + Express + MongoDB Atlas backend) for role-based APAAR ID student management, semester academic record issuance, consent governance, and mobile-first public QR verification.

> **Prototype Note:** APAAR verification states in this hackathon prototype are **Demo / Simulated** and do not integrate with official government APAAR/ABC APIs.

## Tech Stack
- **Frontend (`client/`)**: React 19, Vite, Tailwind CSS v4, React Router DOM, Axios (`src/api/axios.js` & `src/api/client.js`), `qrcode.react`, `lucide-react`, `react-hot-toast`, Three.js
- **Backend (`server/`)**: Node.js, Express, MongoDB Atlas (`mongoose`), JWT (`jsonwebtoken`), `bcryptjs`, `multer` (PDF/JPG/PNG uploads), `dotenv`, `cors`

## Quick Start

### 1. Backend Setup (`server/`)
See [server/README.md](file:///d:/Eduraksh/server/README.md) for beginner-friendly MongoDB Atlas setup steps.

```bash
cd server
cp .env.example .env
# Add your MongoDB Atlas MONGODB_URI inside server/.env
npm install
npm run dev
```

### 2. Frontend Setup (`client/`)
```bash
cd client
cp .env.example .env
# Set VITE_USE_API=true in client/.env to connect to the live backend (or false for mock mode)
npm install
npm run dev
```

## Demo Credentials (Password: `demo123`)
- **College Dashboard (`institute`)**: `institute@eduraksh.edu.in`
- **Student Dashboard (`student`)**: `aarav.sharma@eduraksh.edu.in`
- **Admin Console (`admin`)**: `admin@eduraksh.edu.in`

## Routes
- `/` & `/login` — Interactive Login (`Sign In`, `Create Account`, and 1-click Demo Credentials)
- `/verify/:token` — Public mobile-first QR verification page (no login/navbar required)
- `/institute/dashboard` — Institute student registry (single + CSV bulk upload), APAAR review, records, documents & faculty
- `/students/:id` — Student academic dossier & Verification QR generator
- `/student/dashboard` — Student profile, transcripts, Document Vault, QR sharing & consent toggle
- `/admin/dashboard` — Platform users, institutions directory, compliance & audit logs
