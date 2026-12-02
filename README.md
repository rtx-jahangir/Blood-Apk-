# BloodSearch v2.5.0 — Bangladesh Direct Blood Donor & Emergency SOS Network

**Project Root Folder**: `bloodsearch-emergency-network`

Production-hardened emergency blood donor search, multi-donor SOS radius escalation, hospital & blood bank inventory, consent-gated privacy vault, and real-time transfusion coordination platform covering all 64 districts of Bangladesh.

## Technology Stack

- **Frontend**: React 19, TypeScript, Tailwind CSS v4, Vite 8, Workbox PWA (`vite-plugin-pwa`), OpenStreetMap Leaflet, Lucide icons, Motion
- **Backend & Real-Time**: Express 4 (`server.ts`), native RFC-6455 WebSocket hub (`/ws`), Server-Sent Events (`/api/v1/events/stream`), Vercel serverless entrypoint (`api/index.ts`)
- **Database & ORM**: PostgreSQL 16 via Neon Serverless / `pg` + Drizzle ORM (`28` relational tables); automatic local embedded PostgreSQL (`@electric-sql/pglite`) under `.data/bloodsearch-main-pg` when `DATABASE_URL` is unset in non-serverless dev mode
- **Authentication**: Google OIDC (`RS256` JWKS verification + atomic single-use `oidc_nonces`), salted `scrypt` Email/Password with 5-attempt lockout, Bangladesh Mobile OTP (`HMAC-SHA256`), and 256-bit SHA-256 opaque sessions (`HttpOnly` cookie + `X-CSRF-Token`, or `Authorization: Bearer` for Android)
- **Mobile**: Capacitor 8 Android native project (`/android`, `bd.bloodsearch.app`)

---

## Running From a Fresh Installation

### Prerequisites
- Node.js `>= 20.0.0` and `npm` (or `bun`)
- Optional for cloud deployment: Neon PostgreSQL database (`DATABASE_URL` & `DIRECT_DATABASE_URL`) and Google OAuth 2.0 Web Client credentials

### Local Development Setup
```bash
# 1. Enter the extracted project root folder
cd bloodsearch-emergency-network

# 2. Install dependencies cleanly from the lockfile
npm install

# 3. Create your local environment file from the template
cp .env.example .env

# 4. (Optional if connecting to external Neon/PostgreSQL) Apply schema migrations
npm run db:migrate

# 5. Start the Express API + Vite dev server on http://localhost:3000
npm run dev
```

When `DATABASE_URL` is left blank locally, BloodSearch automatically initializes embedded PostgreSQL 16 (`.data/bloodsearch-main-pg`) with all 28 tables on first request.

### Automated Verification Commands
```bash
# Run all 5 integration & security test suites (40 tests)
npm test

# Strict TypeScript check
npm run lint

# Build production web & PWA bundle into dist/
npm run build

# Run production build locally
NODE_ENV=production npm run start
```

### Android APK Sync & Build
```bash
# Build web assets and sync into the Capacitor Android project
npm run apk:build

# Compile Debug or Release APK using Gradle (requires JDK 17/21 & Android SDK)
cd android && ./gradlew :app:assembleDebug
```
See [`ANDROID_BUILD_GUIDE.md`](./ANDROID_BUILD_GUIDE.md) for release keystore signing (`apksigner`) and Play Store AAB instructions.

---

## Documentation Index

- [`PROJECT_STRUCTURE.md`](./PROJECT_STRUCTURE.md) — Complete repository architecture and directory map
- [`API_DOCUMENTATION.md`](./API_DOCUMENTATION.md) — All REST, OAuth, OTP, Emergency, Admin, and WebSocket endpoints
- [`SECURITY_AUDIT.md`](./SECURITY_AUDIT.md) — Full vulnerability audit findings, severities, and verified remediations
- [`SECURITY_IMPLEMENTATION.md`](./SECURITY_IMPLEMENTATION.md) — Defense-in-depth controls implemented across auth, API, DB, privacy, and APK
- [`BUG_FIX_REPORT.md`](./BUG_FIX_REPORT.md) — Root-cause breakdown of bugs identified and fixed
- [`TEST_REPORT.md`](./TEST_REPORT.md) (and [`TESTING_REPORT.md`](./TESTING_REPORT.md)) — Executed automated tests, build checks, dependency audit, and live HTTP verification results
- [`ENVIRONMENT_VARIABLES.md`](./ENVIRONMENT_VARIABLES.md) & [`ENVIRONMENT_SETUP.md`](./ENVIRONMENT_SETUP.md) — Full variable catalog and frontend/backend secret isolation rules
- [`DEPLOYMENT_GUIDE.md`](./DEPLOYMENT_GUIDE.md) — Neon provisioning, Cloud Run / Vercel deployment, and backup/restore workflow
