# BloodSearch — Environment Configuration & Secret Isolation Guide

## 1. Strict Frontend vs. Backend Variable Separation

BloodSearch v2.5.0 enforces a hard build-time and runtime boundary between public browser/APK configuration (`VITE_*`) and private server-only secrets:

- `vite.config.ts` strips and warns on any `VITE_DATABASE_URL`, `VITE_DIRECT_DATABASE_URL`, `VITE_NEON_*`, `VITE_PGPASSWORD`, or `VITE_POSTGRES_*` environment variables during frontend bundling.
- `src/db/neonConfig.ts` and `src/db/index.ts` throw `FATAL_SECURITY_VIOLATION` if imported in browser or Capacitor WebView contexts.
- ESLint (`eslint.config.js`) prohibits client modules from importing `pg`, `@neondatabase/serverless`, `drizzle-orm`, or `src/db/*`.

See [`ENVIRONMENT_VARIABLES.md`](./ENVIRONMENT_VARIABLES.md) for the complete table of every backend and `VITE_*` variable used in this codebase, and copy `.env.example` to `.env` for local configuration.

---

## 2. Environment Isolation (Development vs. Test vs. Production)

1. **Local Development (`NODE_ENV=development`)**:
   - Copy `.env.example` to `.env` (gitignored).
   - If `DATABASE_URL` is provided, Express connects over TLS (`sslmode=verify-full`) to PostgreSQL/Neon.
   - If `DATABASE_URL` is omitted locally, `src/db/index.ts` bootstraps embedded PostgreSQL 16 (`@electric-sql/pglite`) persisted under `.data/bloodsearch-main-pg`.
2. **Automated Testing (`npm test`)**:
   - Suites run isolated in-memory `@electric-sql/pglite` instances (`BLOODSEARCH_DISABLE_EMBEDDED_PG=true` or fresh `PGlite()`), never touching `.data/bloodsearch-main-pg` or cloud databases.
3. **Production (`NODE_ENV=production`)**:
   - Provide `DATABASE_URL` (`-pooler`), `DIRECT_DATABASE_URL`, `APP_URL`, `CORS_ALLOWED_ORIGINS`, `SUPER_ADMIN_EMAIL`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `OTP_HMAC_SECRET`, and `AUDIT_IP_SALT` via platform secret manager.
   - Dev OTP Sandbox and Google OAuth Sandbox are strictly blocked (`403`) in production.
   - `Strict-Transport-Security` (HSTS), strict production CORS allowlisting, CSP, and WebSocket `Origin` validation are automatically enforced.
   - Native Android APKs connect exclusively over HTTPS to `VITE_API_BASE_URL` using `Authorization: Bearer bs_sess_...` — zero database credentials exist inside any APK.
