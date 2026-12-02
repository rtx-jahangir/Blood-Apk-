# BloodSearch v2.5.0 — Environment Variables Reference

All sensitive backend secrets (`DATABASE_URL`, `DIRECT_DATABASE_URL`, `GOOGLE_CLIENT_SECRET`, `OTP_HMAC_SECRET`, SMS keys, keystore credentials) **must never** be prefixed with `VITE_`. `vite.config.ts` and `src/db/neonConfig.ts` explicitly block `VITE_` database secrets from entering browser or APK bundles.

## 1. Server Runtime & Network Security (`Backend Only`)

| Variable | Required | Public/Private | Purpose |
| :--- | :--- | :--- | :--- |
| `NODE_ENV` | Recommended | Private | `development` \| `test` \| `production`. Controls HSTS, strict production CORS, cookie `Secure` heuristics, and disables dev OTP/OAuth sandboxes in `production`. |
| `PORT` | Optional | Private | HTTP/WebSocket listen port for Express (defaults to `3000`). |
| `APP_URL` | Recommended (Prod) | Public URL (Server config) | Canonical origin (`https://your-domain.com`) allowed for CORS & OAuth `/auth/callback`. |
| `SHARED_APP_URL` | Optional | Public URL (Server config) | Secondary platform/preview URL allowed in CORS and OAuth callback origin checks. |
| `CORS_ALLOWED_ORIGINS` | Recommended (Prod) | Server config | Comma-separated list of allowed origins (`https://app.example.org,capacitor://localhost`). |
| `ALLOWED_ORIGINS` | Optional | Server config | Additional comma-separated origin allowlist merged alongside `CORS_ALLOWED_ORIGINS`. |
| `CAPACITOR_ALLOW_NATIVE_ORIGIN` | Optional | Server config | Set to `'false'` to disallow `capacitor://localhost` & `https://localhost` WebView origins (defaults to enabled). |
| `VERCEL` / `AWS_LAMBDA_FUNCTION_NAME` | Platform-set | Platform | Detected automatically to avoid starting a standalone HTTP listener inside serverless functions. |
| `BLOODSEARCH_SERVERLESS_MODE` | Platform/Internal | Internal | Set `'true'` by `api/index.ts` when running as a Vercel serverless handler. |

---

## 2. Database Configuration (`Backend Only — NEVER Prefix With VITE_`)

| Variable | Required | Public/Private | Purpose |
| :--- | :--- | :--- | :--- |
| `DATABASE_URL` | **Yes (Prod)** | **Private** | Pooled PostgreSQL/Neon connection URI (`-pooler`). If omitted outside serverless mode, BloodSearch falls back to local embedded PostgreSQL (`@electric-sql/pglite`) in `.data/bloodsearch-main-pg` (or in-memory during tests). |
| `DIRECT_DATABASE_URL` | **Yes (Migrations)** | **Private** | Direct unpooled PostgreSQL URI used by `drizzle-kit migrate`, `drizzle-kit generate`, and `scripts/backup-neon.ts`. |
| `POSTGRES_URL` / `POSTGRES_PRISMA_URL` / `NEON_DATABASE_URL` | Optional | **Private** | Recognized fallback aliases if `DATABASE_URL` is unset (Vercel/Neon integration compatibility). |
| `DB_CUTOVER_MODE` | Optional | Private | `NEON_PRIMARY` (default) \| `MAINTENANCE_READ_ONLY` (blocks DB writes during scheduled maintenance). |
| `NEON_PLAN_TIER` | Optional | Private | `FREE` (default) \| `LAUNCH` \| `SCALE`. Controls monitoring guidance in `/api/v1/db/health`. |
| `DB_POOL_MAX` | Optional | Private | Max `pg.Pool` client connections (`2..25`, default `10`). |
| `DB_CONNECT_TIMEOUT_MS` | Optional | Private | Connection acquisition timeout in milliseconds (default `12000`). |
| `DB_IDLE_TIMEOUT_MS` | Optional | Private | Idle pool client close timeout in milliseconds (default `20000`). |
| `DB_STATEMENT_TIMEOUT_MS` | Optional | Private | Per-query SQL execution timeout in milliseconds (default `15000`). |
| `BLOODSEARCH_DISABLE_EMBEDDED_PG` | Test/Serverless | Internal | Set `'true'` in `api/index.ts` or isolated in-memory test suites so disk `.data/bloodsearch-main-pg` is not locked. |
| `ALLOW_DESTRUCTIVE_RESTORE` | Optional | **Private** | Must be explicitly `'true'` to permit `scripts/restore-neon-verify.ts` or destructive logical database restoration. |

---

## 3. Authentication, OIDC & Governance (`Backend Only`)

| Variable | Required | Public/Private | Purpose |
| :--- | :--- | :--- | :--- |
| `SUPER_ADMIN_EMAIL` | Recommended | Private | Primary owner email automatically resolved to `SUPER_ADMIN` role in PostgreSQL RBAC checks. |
| `GOOGLE_CLIENT_ID` | Recommended (Prod) | Semi-Public | Google OAuth 2.0 / OIDC Client ID (`OAUTH_CLIENT_ID` also accepted as fallback). |
| `GOOGLE_CLIENT_SECRET` | Recommended (Prod) | **Private** | Google OAuth Client Secret (`OAUTH_CLIENT_SECRET` fallback). When unset in non-production, dev Google Sandbox chooser is permitted (`403` in `production`). |
| `OTP_HMAC_SECRET` | Recommended (Prod) | **Private** | >=32-char secret key for HMAC-SHA256 Bangladesh OTP challenge digests (ephemeral random 256-bit key generated per process if unset). |
| `AUDIT_IP_SALT` | Recommended (Prod) | **Private** | Secret salt used when hashing client IPs (`sha256Short` / `IP:<raw>`) for immutable `audit_logs` & rate-limit keys. |
| `ENABLE_DEV_OTP_SANDBOX` | Optional | Private | Defaults `'true'` outside production. Strictly forced `false` whenever `NODE_ENV=production`. |
| `BLOODSEARCH_DISABLE_OWNER_AUTO_RECOVERY` | Optional | Private | Set `'true'` to disable dev-only owner auto-recovery outside production (always disabled in `production`). |

---

## 4. SMS & Push Dispatch Gateways (`Optional, Backend Only`)

| Variable | Required | Public/Private | Purpose |
| :--- | :--- | :--- | :--- |
| `SMS_PROVIDER` | Optional | Private | Emergency SOS SMS dispatch driver: `NONE` (default) \| `TWILIO` \| `WEBHOOK_BD`. |
| `TWILIO_ACCOUNT_SID` / `TWILIO_AUTH_TOKEN` / `TWILIO_FROM_NUMBER` | Conditional | **Private** | Twilio REST API credentials when `SMS_PROVIDER=TWILIO`. |
| `SMS_WEBHOOK_URL` / `SMS_WEBHOOK_API_KEY` | Conditional | **Private** | Public HTTPS webhook (private/loopback SSRF blocked) & Bearer token when `SMS_PROVIDER=WEBHOOK_BD`. |
| `OTP_SMS_PROVIDER` | Optional | Private | Mobile OTP SMS gateway driver: `NONE` (default) \| `W3SMS` \| `ZENDSMS` \| `BTRC_CUSTOM`. |
| `W3SMS_API_URL` / `W3SMS_API_KEY` / `W3SMS_SENDER_ID` | Conditional | **Private** | W3 SMS Bangladesh HTTPS endpoint, key, and sender ID. |
| `ZENDSMS_API_URL` / `ZENDSMS_API_KEY` / `ZENDSMS_SENDER_ID` | Conditional | **Private** | ZendSMS Bangladesh HTTPS endpoint, key, and sender ID. |
| `BTRC_SMS_API_URL` / `BTRC_SMS_API_KEY` / `BTRC_SMS_SENDER_ID` | Conditional | **Private** | Generic BTRC-compliant Bangladesh SMS HTTPS REST gateway credentials. |
| `WEB_PUSH_VAPID_PUBLIC_KEY` | Optional | Public | Public VAPID key surfaced via `/api/capabilities` when Web Push is configured. |

---

## 5. Android APK Signing & Digital Asset Links

| Variable | Required | Public/Private | Purpose |
| :--- | :--- | :--- | :--- |
| `ANDROID_APK_PACKAGE_NAME` | Optional | Public | Android package ID served at `/.well-known/assetlinks.json` (default `bd.bloodsearch.app`). |
| `ANDROID_APK_SHA256_FINGERPRINT` | Recommended (Prod) | Public | Comma-separated uppercase SHA-256 certificate fingerprints (`AA:BB:...`) for Trusted Web Activity / App Links verification. |
| `ANDROID_KEYSTORE_PATH` | Release APK Only | **Private** | Path to `.jks`/`.keystore` file used by `android/app/build.gradle` during signed release builds. |
| `ANDROID_KEYSTORE_PASSWORD` | Release APK Only | **Private** | Release keystore password (CI secret only). |
| `ANDROID_KEY_ALIAS` | Release APK Only | **Private** | Key alias inside the Android release keystore. |
| `ANDROID_KEY_PASSWORD` | Release APK Only | **Private** | Key entry password inside the Android release keystore. |

---

## 6. Frontend Build Variables (`VITE_*` — Safe Public Bundle Only)

| Variable | Required | Public/Private | Purpose |
| :--- | :--- | :--- | :--- |
| `VITE_API_BASE_URL` | Conditional (APK) | Public | Base API origin (e.g. `https://api.bloodsearch.org`) for Capacitor native builds where relative `/api/v1/*` resolves to `localhost`. Leave blank on same-origin web builds. |
| `VITE_GOOGLE_CLIENT_ID` | Optional | Public | Public Google OAuth Client ID mirrored to frontend if needed (backend `GOOGLE_CLIENT_ID` takes precedence). |
| `VITE_BRAND_NAME` | Optional | Public | White-label platform title (default `BloodSearch`). |
| `VITE_BRAND_TAGLINE` | Optional | Public | Subtitle/tagline (default `FIND BLOOD. SAVE LIFE.`). |
| `VITE_ORG_NAME` | Optional | Public | Operating organization name (default `Bangladesh Emergency Blood Network`). |
| `VITE_SUPPORT_PHONE` | Optional | Public | Emergency helpline displayed in UI (default `16263`). |
| `VITE_SUPPORT_EMAIL` | Optional | Public | Support contact email displayed in UI (default `support@bloodsearch.org`). |
| `VITE_SUPER_ADMIN_EMAIL` | Optional | Public | Optional UI hint for admin console display (server RBAC remains authoritative). |
| `VITE_DEFAULT_REAL_ONLY_MODE` | Optional | Public | Set `'true'` to hide client showcase demo donors by default. |
| `BUILD_ID` | Optional | Public | Custom release identifier embedded into `dist/version.json` (`__APP_BUILD_ID__`). |
