# BloodSearch v2.5.0 — Project Structure & Architecture Overview

Exact project root folder name: `bloodsearch-emergency-network` (from `"name": "bloodsearch-emergency-network"` in `package.json`).

## 1. High-Level Architecture

- **Frontend**: React 19 + TypeScript + Tailwind CSS v4 + Vite 8 + Workbox PWA (`vite-plugin-pwa`) + OpenStreetMap Leaflet.
- **Backend API & Realtime Server**: Express 4 (`server.ts`, `/api/v1/*`, `/api/emergency/*`, `/api/auth/otp/*`, `/auth/callback`) with a native RFC-6455 WebSocket hub (`/ws`) and Server-Sent Events (`/api/v1/events/stream`).
- **Serverless Adapter**: `api/index.ts` (Vercel serverless entry wrapping `createEmergencyApiApp()` with fail-closed `503` fallback).
- **Database & ORM**: PostgreSQL 16 via `@neondatabase/serverless` / `pg` + Drizzle ORM (`drizzle-orm`) in production, and embedded PostgreSQL 16 (`@electric-sql/pglite`) automatically for local development/tests when `DATABASE_URL` is absent. Contains **28 relational tables**.
- **Authentication**: Google OIDC (`RS256` JWKS verification + cryptographic single-use `oidc_nonces`), salted `scrypt` Email/Password with 5-attempt lockout, Bangladesh mobile OTP (HMAC-SHA256 challenge digests), and SHA-256 hashed 256-bit opaque session tokens (`HttpOnly` cookie + `X-CSRF-Token`, or `Authorization: Bearer` for Capacitor).
- **Mobile Runtime**: Capacitor 8 Android project under `/android` (`bd.bloodsearch.app`).

---

## 2. Directory & File Breakdown

```text
bloodsearch-emergency-network/
├── .env.example                           # Safe placeholder-only environment variable template
├── .gitignore                             # Excludes node_modules, .env*, .data, dist, APKs, ZIPs, keystores
├── .github/workflows/build-apk.yml        # GitHub Actions CI workflow for Android APK builds
├── api/
│   └── index.ts                           # Serverless entrypoint wrapping Express with fail-closed fallback
├── android/                               # Capacitor 8 native Android project (Java/Gradle, package bd.bloodsearch.app)
│   ├── app/
│   │   ├── build.gradle                   # Android SDK targets, ProGuard & signing env config
│   │   └── src/main/AndroidManifest.xml   # Network security, minimal permissions, URL intent queries
│   └── ...
├── drizzle/
│   ├── 0000_bloodsearch_neon_core.sql     # Primary 28-table PostgreSQL DDL migration
│   ├── least_privilege_roles.sql          # Separation of migrator DDL vs runtime DML PostgreSQL roles
│   ├── optional_postgis.sql               # Optional PostGIS geospatial index extension
│   ├── rollback_0000_drop_all.sql         # Clean schema rollback script
│   └── meta/                              # Drizzle-kit migration journal & snapshots
├── drizzle.config.ts                      # Drizzle CLI migration config (DIRECT_DATABASE_URL / DATABASE_URL)
├── eslint.config.js                       # ESLint flat config (blocks DB/ORM imports in frontend files)
├── index.html                             # HTML shell, CSP-safe fonts, PWA & OpenGraph meta
├── metadata.json                          # Application manifest metadata
├── package.json                           # Scripts, dependencies, and devDependencies
├── bun.lock                               # Locked dependency graph for reproducible installs
├── tsconfig.json                          # Strict TypeScript compiler configuration
├── vercel.config / vercel.json            # Vercel rewrites & route dispatch to api/index.ts
├── vite.config.ts                         # Vite 8 + Tailwind v4 + Workbox PWA + VITE_* DB secret guard
├── server.ts                              # Main Express server, security middleware, CORS, OAuth, WS hub
├── scripts/
│   ├── backup-neon.ts                     # Logical JSON+SQL backup CLI with SHA-256 verification
│   ├── restore-neon-verify.ts             # Safe destructive-restore guard + verification script
│   └── package-buyer.mjs                  # Commercial handover packaging script
├── public/
│   ├── pwa-*.png / favicon-*.png          # PWA & iOS/Android web icons
│   ├── robots.txt                         # Search crawler policy
│   └── downloads/                         # Optional static downloadable docs & SQL helpers
├── src/
│   ├── main.tsx                           # React root mount & PWA registration
│   ├── App.tsx                            # Top-level app shell, Eco Low-Energy toggle, portal switching
│   ├── index.css                          # Tailwind CSS v4 base entry & theme tokens
│   ├── vite-env.d.ts                      # Vite client env type declarations
│   ├── config/
│   │   └── brandConfig.ts                 # White-label branding & admin allowlist defaults
│   ├── db/
│   │   ├── bootstrapSql.ts                # Embedded PGlite & runtime DDL bootstrapper
│   │   ├── index.ts                       # Neon/Pg pool + PGlite fallback + browser import guard
│   │   ├── migrationAndBackupEngine.ts    # Schema introspection & SHA-256 verified backup/restore engine
│   │   ├── neonConfig.ts                  # TLS (`sslmode=verify-full`) & URL credential redaction validator
│   │   ├── neonMonitor.ts                 # DB health, latency, & table row diagnostics
│   │   ├── schema.ts                      # Drizzle ORM schema (28 PostgreSQL tables + relations)
│   │   └── repositories/
│   │       └── bloodSearchRepo.ts         # Server-authoritative DB queries, RBAC, IDOR & Privacy Vault
│   ├── server/
│   │   ├── authAndSessionService.ts       # OIDC JWKS, Scrypt hashing, opaque sessions, CSRF checks
│   │   ├── distributedRateLimiter.ts      # PostgreSQL `rate_limit_buckets` fixed/sliding rate limiter
│   │   ├── neonRoutes.ts                  # Express `/api/v1/*` REST API router
│   │   ├── otpService.ts                  # CSPRNG 6-digit Bangladesh mobile OTP engine
│   │   ├── realtimeHub.ts                 # Native WebSocket (`/ws`) + SSE (`/api/v1/events/stream`) hub
│   │   └── smsGateway.ts                  # Pluggable SSRF-guarded SMS adapters (NONE/W3SMS/ZENDSMS/BTRC)
│   ├── services/
│   │   ├── bloodSearchService.ts          # Frontend API client (cookie/CSRF & Bearer session management)
│   │   └── capacitorBridge.ts             # Native Android Capacitor preferences/geolocation bridge
│   ├── utils/
│   │   ├── adminRoute.ts                  # Client route helpers & Super Admin email hint checks
│   │   ├── appUpdateManager.ts            # `/version.json` update polling & PWA cache refresh
│   │   ├── audioAlert.ts                  # Web Audio API emergency SOS chime generator
│   │   ├── bdPhoneValidator.ts            # Bangladesh carrier & E.164 normalization (ASCII + Bangla)
│   │   ├── donorMatcher.ts                # Compatibility rules, Haversine ranking, escalation tiers
│   │   ├── geolocation.ts                 # Browser & Capacitor GPS coordinate helper
│   │   ├── secureMainDbClient.ts          # Typed `/api/v1/*` HTTP helper with CSRF header forwarding
│   │   ├── securityShield.ts              # HTML escaping, phone masking, safe href/image validators
│   │   ├── sosAlertEngine.ts              # Client SOS alert orchestration
│   │   └── translations.ts                # Bilingual English / Bengali dictionary
│   ├── data/
│   │   ├── bangladeshGeo.ts               # 64 districts & hospital coordinates
│   │   ├── compatibility.ts               # ABO/Rh compatibility matrix data
│   │   ├── mockDonors.ts                  # Demo-only fallback dataset (strictly client showcase mode)
│   │   └── mockEnterpriseData.ts          # Hospital/blood bank baseline seed datasets
│   ├── hooks/
│   │   └── usePWAInstall.ts               # PWA install prompt hook
│   └── components/                        # Modular UI portals, donor directory, maps, chat, auth modals
└── tests/
    ├── emergencyContactSystem.test.ts     # Matching, XSS escaping, audit isolation & contact tests
    ├── neonDatabaseSystem.test.ts         # 28-table schema, RBAC, IDOR, privacy vault & backup tests
    ├── otpAuthSystem.test.ts              # BD OTP normalization, HMAC digests, rate limits & gateway tests
    ├── productionHardeningAndOidc.test.ts # OIDC, CSRF, lockout, CORS, WS origin & serverless fail-closed
    └── userAuthLifecycleStepByStep.test.ts# End-to-end user registration, login, profile & session flows
```
