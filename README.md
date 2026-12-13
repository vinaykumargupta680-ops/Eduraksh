# VidyaSatya — APAAR ID Academic Verification Platform

React + Vite + Tailwind CSS frontend for role-based APAAR ID student management, semester academic record issuance, consent governance, and mobile-first public QR verification.

## Tech Stack
- **Frontend**: React 19, Vite, Tailwind CSS v4
- **Routing**: React Router DOM
- **API Client**: Axios (`src/api/axios.js`) + connected mock store (`src/api/mockData.js`)
- **QR & Icons**: `qrcode.react`, `lucide-react`, `react-hot-toast`

## Quick Start

```bash
cd client
cp .env.example .env
npm install
npm run dev
```

## Routes
- `/` & `/login` — Animated Lamp Login (`Sign In`, `Create Account`, and 1-click Demo Credentials)
- `/verify/:token` — Public mobile-first QR verification page (no login/navbar required)
- `/institute/dashboard` — Institute student registry (single + CSV bulk upload) & records
- `/students/:id` — Student academic dossier & Verification QR generator
- `/student/dashboard` — Student profile, transcripts, QR sharing & consent toggle
- `/aicte/dashboard` — Institute approval queue & state/institute reports
- `/admin/dashboard` — Platform users, institutes directory & audit logs
