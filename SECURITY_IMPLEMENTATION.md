# BloodSearch v2.5.0 — Security Architecture & Controls Implementation

## 1. Injection & Input Hardening
- **Parameterized SQL**: All database queries use Drizzle ORM bound parameters against PostgreSQL 16 (`src/db/repositories/bloodSearchRepo.ts`, `src/server/authAndSessionService.ts`). No raw interpolated SQL strings exist in runtime routes.
- **NoSQL / Prototype / Operator Blocking**: `server.ts` middleware (`hasMaliciousObjectKeysOrNullBytes`) recursively blocks `__proto__`, `constructor`, `prototype`, `$`-prefixed keys, null bytes, bidi control characters, and query parameter array pollution (`400 MALICIOUS_PAYLOAD_BLOCKED`).
- **Strict Payload Validation**:
  - Domain validators enforce bounded string lengths, blood group enums, coordinate bounds (`assertOptionalCoordinates`), Bangladesh mobile phone normalization (`normalizeBangladeshPhone`), `contactPreference` enum (`CALL_ALLOWED`, `WHATSAPP_ONLY`, `IN_APP_ONLY`, `DND` -> `400 INVALID_CONTACT_PREFERENCE`), and `contactVisibility` privacy tiers.
  - Image/avatar data URLs are checked by `validateSafeImageDataUrl` (`image/png`, `image/jpeg`, `image/webp` only, blocking `image/svg+xml` and oversized payloads).
- **WAF / Automated Probe Filtering**: Blocks known scanner user-agents (`sqlmap`, `nikto`, `nuclei`, `burpsuite`, etc.), path traversal (`..`, `%2e%2e`), and direct HTTP access to `/server.ts`, `/.env*`, `/drizzle/*`, `/src/*`, `/backups/*`, `/tests/*`, and `/*.md` (`403 FORBIDDEN_RESOURCE`).

## 2. Cross-Site & Transport Defenses
- **XSS Prevention**:
  - React JSX safe text binding across views plus `escapeHtml()` for Leaflet HTML map tooltips (`tests/emergencyContactSystem.test.ts`).
  - Zero `.innerHTML` or `dangerouslySetInnerHTML` HTML injection sinks.
- **CSRF Protection**:
  - Browser cookies are `HttpOnly`, `SameSite=None; Secure; Partitioned` (HTTPS) or `SameSite=Lax` (local HTTP).
  - Cookie-authenticated state-changing requests (`POST`, `PUT`, `PATCH`, `DELETE`) require a valid session-bound `X-CSRF-Token` verified via `crypto.timingSafeEqual` against `csrfTokenHash` in `login_sessions`.
  - Cross-site `POST/PUT/PATCH/DELETE` requests without an `Origin` header with `Sec-Fetch-Site: cross-site` are rejected (`403 CSRF_CROSS_SITE_BLOCKED`).
- **Clickjacking & Security Headers**:
  - Strict `Content-Security-Policy` (`object-src 'none'`, `base-uri 'self'`, `form-action 'self'`, constrained `frame-ancestors`), `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, and `Strict-Transport-Security` (2-year preload in production).
- **Open Redirect & OAuth Origin Safety**:
  - `resolveAppCallbackRedirectUri` accepts `?redirectOrigin=` only when it matches same-host, configured `APP_URL`/`CORS_ALLOWED_ORIGINS`, or non-production localhost.
  - OAuth popup `/auth/callback` restricts `window.opener.postMessage` strictly to `window.location.origin`.
- **WebSocket Origin Guard**:
  - Native `/ws` upgrade handler validates `Origin` via `evaluateRequestOrigin`, rejecting cross-origin hijack attempts with `HTTP/1.1 403 Forbidden`.

## 3. Authentication, Sessions & Access Control
- **Google OIDC (`RS256` JWKS)**: Verifies Google ID token signature against Google public JWKs (`https://www.googleapis.com/oauth2/v3/certs`), validates `iss`, `aud`, `exp`, `iat`, and `email_verified === true`, and consumes a single-use cryptographic `nonce` + `state` stored in `oidc_nonces` (10-minute TTL).
- **Password Cryptography**: Salted `scrypt` (`N=16384, r=8, p=1`, 64-byte derived key) with NFKC normalization, `crypto.timingSafeEqual`, dummy-salt verification on unknown emails (anti-timing enumeration), and 5-attempt / 15-minute lockout (`429 ACCOUNT_TEMPORARILY_LOCKED`).
- **Anti-Enumeration Password Reset**: `/api/v1/auth/password-reset/request` returns uniform `200` regardless of account existence; reset tokens are SHA-256 hashed, expire in 15 minutes, are single-use, and revoke all existing user sessions upon completion.
- **Bangladesh Mobile OTP**: CSPRNG 6-digit codes stored strictly as salted `HMAC-SHA256` digests (`timingSafeEqual`), 5-minute TTL, 5 max attempts, 60s resend cooldown, per-phone (5/15m) & per-IP (10/15m) limits, and forced sandbox disablement (`403`) in production.
- **Opaque Session Tokens**: 256-bit `bs_sess_...` tokens stored exclusively as SHA-256 digests in `login_sessions` (`7d` standard, `12h` admin). Sessions rotate on login and privilege changes, and immediately fail closed if `accountStatus !== 'ACTIVE'`.
- **Server-Authoritative RBAC & IDOR**:
  - `resolveActorRole()` queries `admin_roles` and `SUPER_ADMIN_EMAIL` on the backend (`SUPER_ADMIN`, `CO_ADMIN`, `MODERATOR`, `USER`).
  - Direct chat rooms (`direct_chat_rooms`), live donor trips (`live_donor_trips`), donor deletions, and SOS escalations validate participant/owner authorization server-side (`403 FORBIDDEN`).

## 4. API Abuse & SSRF Prevention
- **Distributed Rate Limiting**: Backed by PostgreSQL `rate_limit_buckets` (`consumeDistributedRateLimit`) alongside bounded in-memory emergency SOS rate/duplicate buckets, returning `429 RATE_LIMITED` + `Retry-After`.
- **JSON Body Limit & Strict Parsing**: `express.json({ limit: '512kb', strict: true })` with sanitized `400 MALFORMED_JSON_PAYLOAD` responses and 2048-char max URL length (`414 URI_TOO_LONG`).
- **Production CORS**: Exact `Host`, `APP_URL`, `SHARED_APP_URL`, `CORS_ALLOWED_ORIGINS`, `ALLOWED_ORIGINS`, and Capacitor native origins only when `NODE_ENV === 'production'`.
- **Fail-Closed Serverless Fallback**: `api/index.ts` returns `503 SERVICE_UNAVAILABLE` if Express fails to handle a request, never issuing fallback tokens.
- **Outbound SSRF Guards**: `isSafePublicHttpsEndpoint()` and `isSafeHttpsWebhookUrl()` require `https://` and block localhost, `.local`, `127.0.0.0/8`, `10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`, `169.254.0.0/16`, and `[::1]`.

## 5. Database Security & Donor Privacy Vault
- **Client Isolation**: `src/db/neonConfig.ts` and `src/db/index.ts` throw immediately in browser contexts; `vite.config.ts` strips `VITE_` DB variables; ESLint restricts DB/ORM imports from client code.
- **TLS Enforcement**: `validateAndNormalizeNeonUrl` defaults remote connections to `sslmode=verify-full`, rejects `disable`/`allow`, and redacts credentials in logs via `redactDatabaseUrl()`.
- **Image & Slip Protection**: Upload validator `validateSafeImageDataUrl` restricts images to raster PNG/JPEG/WEBP with magic-byte checks and size limits; `hospitalSlipDataUrl` in `GET /api/v1/requests` is disclosed strictly to the request owner, admins, and active non-declined responders (`null` for all other callers).
- **Least-Privilege SQL Roles**: `drizzle/least_privilege_roles.sql` separates `bloodsearch_migrator` (DDL) from `bloodsearch_app_runtime` (least-privilege DML, revoking `DROP`, `ALTER`, `TRUNCATE`, and `DELETE ON audit_logs`).
- **4-Tier Privacy Vault (`private_contacts`)**:
  - Public search reads `donor_profiles` only (rounded 3-decimal coordinates, masked phones like `+88017******78`).
  - Phone/WhatsApp/Facebook disclosure enforces `PUBLIC_OPT_IN`, `REQUEST_ONLY` (24-hour time-boxed seeker grant via `contact_requests`), `EMERGENCY_VERIFIED_ONLY`, or `DND_PRIVATE` (`403 DONOR_DND_PRIVATE`).
  - Bulk CSV/JSON export controls are disabled in Admin Portal.

## 6. Android APK Security
- Cleartext HTTP disabled (`android:usesCleartextTraffic="false"`, `network_security_config.xml` system CA only).
- `android:allowBackup="false"` and `android:fullBackupContent="false"` prevent ADB storage extraction.
- Release builds enforce `debuggable false`, `minifyEnabled true`, `shrinkResources true` with Capacitor `@PluginMethod` ProGuard keep rules, and inject signing keys solely via CI environment variables (`ANDROID_KEYSTORE_*`).
