# Multi User Real Time Chatting System (Node.js + React)

A production-style chat app with secure signup/login & email verification, WebSocket messaging, emoji reactions, read/delivered receipts, room invites (code & deep-link), search, and a responsive dark UI.

**Frontend (Vercel):** https://multi-user-chatting-system.vercel.app/
**Backend (Render):** https://multi-user-chatting-system.onrender.com  
**Database:** Neon Postgres

---

## Table of Contents

- [Features](#features)
- [Tech Stack](#tech-stack)
- [Monorepo Layout](#monorepo-layout)
- [Environment Variables](#environment-variables)
- [Local Development](#local-development)
  - [Backend](#backend)
  - [Frontend](#frontend)
- [Invites & Deep-Linking](#invites--deep-linking)
- [Deploy](#deploy)
  - [Backend → Render](#backend--render)
  - [Frontend → Vercel](#frontend--vercel)
- [Troubleshooting](#troubleshooting)
- [Security Notes](#security-notes)
- [License](#license)

---

## Features

- **Auth & Email Verification**
  - JWT (access/refresh), email verification via Gmail SMTP (app password)
- **Rooms**
  - Public/private, invite by **code** or **shareable link**
- **Real-time Chat**
  - WebSockets for new messages and typing indicators
  - Delivered / read receipts
  - Emoji reactions
- **Search**
  - Client-side message search within a room
- **Responsive UI**
  - Works on desktop & mobile, dark theme by default
- **Ops**
  - Prometheus metrics (`/metrics`)
  - Optional Sentry integration
  - Strict CORS & security headers

---

## Tech Stack

**Backend:** Node.js (Express) · pg (Postgres) · jsonwebtoken (JWT) · bcrypt · nodemailer (SMTP) · ws (WebSocket) · prom-client (metrics) · @sentry/node  
**Frontend:** React + Vite · Jotai · Framer Motion  
**Infra:** Render (backend) · Vercel (frontend)  
**Optional:** S3-compatible storage (@aws-sdk v3 for presigned URLs), Web Push, Sentry

---



---

## Environment Variables

Create **`backend/.env`** (example):

```env
# ---- Database (Neon) ----
DATABASE_URL=postgresql://USER:PASSWORD@HOST/DB?sslmode=require

# ---- JWT ----
JWT_SECRET=change-this-to-a-long-random-string
JWT_ALGO=HS256
ACCESS_MIN=120
REFRESH_DAYS=14
ISSUER=pychatx

# ---- SMTP (Gmail app password) ----
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=yourgmail@gmail.com
SMTP_PASS=your-google-app-password
SMTP_FROM="PyChatX <yourgmail@gmail.com>"

# ---- CORS / Frontend origin ----
APP_ORIGIN=http://localhost:5173
CORS_ORIGINS=http://localhost:5173,http://127.0.0.1:5173

# ---- Optional: S3 / R2 (uploads) ----
S3_ENDPOINT=
S3_REGION=
S3_ACCESS_KEY=
S3_SECRET_KEY=
S3_BUCKET=
S3_PRESIGN_EXPIRE=3600
S3_PUBLIC_BASE_URL=

# ---- Optional: Sentry / Web Push ----
SENTRY_DSN=
SENTRY_ENV=dev
VAPID_PUBLIC_KEY=
VAPID_PRIVATE_KEY=
VAPID_EMAIL=

```

Create **`frontend/.env.local`** (example):

```env
VITE_BACKEND_URL=http://localhost:8000
VITE_FRONTEND_URL=http://localhost:5173
```


## Monorepo Layout


- **frontend/** — React + Vite app (deployed to Vercel)
- **backend/** — Node.js Express API (deployed to Render)
  - app/ — source (routes, config, db, security, ws)
  - app/sql/bootstrap.sql — optional schema bootstrap executed on startup
  - package.json — Node deps and scripts

---

## Local Development

### Backend

1. Copy env: `backend/.env.example` → `backend/.env` and set at least:
   - `DATABASE_URL` (Postgres, e.g., Neon)
   - `JWT_SECRET` (long random string)
   - `APP_ORIGIN=http://localhost:5173`
2. Install deps: `npm install --prefix backend`
3. Run: `node backend/app/main.js`
4. Verify: open http://localhost:8000/health

### Frontend

1. Create `frontend/.env.local` with:
   - `VITE_BACKEND_URL=http://localhost:8000`
   - `VITE_FRONTEND_URL=http://localhost:5173`
2. Install deps: `npm install --prefix frontend`
3. Run dev server: `npm run dev --prefix frontend`
4. Open http://localhost:5173

---

## Deploy

### Backend → Render

1. Create a Web Service from your repo.
2. Root directory: `backend`
3. Build command: `npm install`
4. Start command: `node app/main.js`
5. Health check path: `/health`
6. Environment (Render Dashboard):
   - `DATABASE_URL`, `JWT_SECRET` (required)
   - `APP_ORIGIN=https://<your-vercel-domain>`
   - Or `CORS_ORIGINS=https://<your-vercel-domain>` (comma-separated if multiple)
   - Optional: SMTP_*, S3_*, PUSH_*, SENTRY_*

### Frontend → Vercel

1. Import project, framework auto-detected (Vite)
2. Build: `npm run build`, Output: `dist`
3. Environment (Vercel):
   - `VITE_BACKEND_URL=https://<your-render-service>.onrender.com`
   - `VITE_FRONTEND_URL=https://<your-vercel-app>.vercel.app`
4. After first deploy, add your Vercel domain to backend CORS on Render and redeploy backend.

---

## Troubleshooting

- Missing `DATABASE_URL`: ensure `backend/.env` exists and the server restarted.
- CORS errors: make sure `APP_ORIGIN` or `CORS_ORIGINS` includes your frontend origin(s).
- WebSocket issues: verify the frontend uses `VITE_BACKEND_URL` with the correct scheme (https → wss).
- Email not sent: check SMTP_* variables and provider-specific requirements (Gmail app password).

---

## Security Notes

- Never commit real secrets. Keep real values in `backend/.env` and `frontend/.env.local` only.
- Rotate `JWT_SECRET` if leaked and revoke refresh tokens as needed.
