# Track Leads — Lead Management & Sales Tracking Platform

> **Every Lead. One Clear Path.**
> كل عميل محتمل... في مساره الصحيح.

Premium SaaS CRM built with **Next.js 16 (App Router) + TypeScript + Tailwind CSS 4 + Prisma**.

## Features

- 🎬 Cinematic split-screen login (Pexels background video, glass card)
- 🌐 Full bilingual experience — English (LTR) / Arabic (RTL) with Roboto + Cairo fonts
- 🔐 Secure session auth (JWT httpOnly cookies, bcrypt hashing, remember-me)
- 💳 **Payment-controlled registration** — InstaPay flow:
  1. Visitor subscribes → submits name, email, mobile, password, InstaPay transaction reference + receipt screenshot
  2. Account stays **inactive** (`PENDING`) — login is blocked with a clear status message
  3. Admin reviews the receipt in `/admin`, approves or rejects with internal notes
  4. Only admin approval activates the account (notification + audit log recorded)
- 🛡️ Duplicate transaction-reference prevention, secure receipt downloads (admin-only route)
- 🔑 Functional forgot/reset password flow (email via Resend when configured, console fallback in dev)
- ⚙️ Admin-configurable InstaPay destination + subscription price (no hardcoded values)
- 🎨 Original SVG logo (tracking path + nodes + target), white/blue/icon variations + favicon

## Quick start

```bash
npm install
npm run db:push     # sync schema to the database
npm run db:seed     # create the admin account + default settings
npm run dev         # http://localhost:3000
```

**Admin login:** `admin@trackleads.com` / `ChangeMe123!` (set via `.env` → `ADMIN_PASSWORD` — change it after first login!)

## Environment (`.env`)

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | Postgres connection (local: direct URL, Vercel: **pooled** URL) |
| `AUTH_SECRET` | Session cookie signing secret |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | Seeded admin credentials |
| `RESEND_API_KEY` | Optional — enables real password-reset emails |

## Deploying to Vercel

1. Import the GitHub repo into Vercel (Next.js auto-detected).
2. Add environment variables:
   - `DATABASE_URL` = the **pooled** connection string (`...@pooled.db.prisma.io...`)
   - `AUTH_SECRET` = a fresh `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`
   - `ADMIN_EMAIL`, `ADMIN_PASSWORD`
3. After the first deploy, run locally against the same DB:
   ```bash
   npm run db:push && npm run db:seed
   ```
4. Log in as admin → **Admin Panel** → set the official InstaPay destination and price.

> ⚠️ Payment receipts are stored on the server filesystem (`uploads/`). On Vercel's serverless filesystem you should later migrate uploads to Vercel Blob/S3 — the DB and everything else works as-is.

## Scripts

| Command | Action |
| --- | --- |
| `npm run dev` | Dev server |
| `npm run build` | Production build |
| `npm run lint` | ESLint |
| `npm run db:push` | Sync Prisma schema |
| `npm run db:seed` | Seed admin + settings |
| `npm run db:studio` | Prisma Studio |
| `node scripts/payment-id.js <REF>` | Look up a payment id (dev) |
| `node scripts/cleanup-test-data.js` | Remove journey test data (dev) |

## Custom OpenCode commands

- `/push` — commit latest changes and push to GitHub `main`
- `/translate` — extract all UI strings into `messages/en.json` + `messages/ar.json` and translate new text (EN + Egyptian Arabic)

## Project structure

```
app/                  # App Router pages + API routes
  login/ subscribe/ dashboard/ admin/  # screens
  api/                # auth, subscribe, admin, secure receipt routes
components/           # Logo, LoginScreen, PaymentForm, AdminConsole, ...
lib/                  # auth (session/password/guards), i18n, prisma, settings, mailer
messages/             # en.json / ar.json translation dictionaries
prisma/               # schema + seed
public/logo/          # SVG logo variations
uploads/              # payment receipts (gitignored, admin-only access)
scripts/              # dev helpers
```
