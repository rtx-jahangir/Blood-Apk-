# BloodSearch v2.5.0 — Backend API Documentation

Base HTTP mounts:
- Primary Neon REST API: `/api/v1/*` (also aliased at `/v1/*`)
- Legacy / Auxiliary Emergency & OTP Endpoints: `/api/emergency/*`, `/api/auth/otp/*`, `/api/capabilities`, `/api/app-version`, `/api/audit/summary`
- Google OAuth Browser Flow: `/auth/callback`, `/auth/google-sandbox` (non-production only)
- Real-Time Streams: `WS /ws` (or `/api/v1/ws`), `GET /api/v1/events/stream` (SSE)

## Authentication & CSRF Rules
1. **Browser Sessions**: Issued via `HttpOnly`, `SameSite=None; Secure; Partitioned` (HTTPS) or `SameSite=Lax` (local HTTP) cookie `bs_session`. Every state-changing request (`POST`, `PUT`, `PATCH`, `DELETE`) authenticated by cookie **must** send the matching `X-CSRF-Token` header.
2. **Capacitor APK / Bearer Clients**: Authenticate with `Authorization: Bearer bs_sess_<token>` (or `X-Session-Token`).

---

## 1. Authentication & Session Lifecycle (`/api/v1/auth/*` & `/api/auth/otp/*`)

| Method | Path | Auth | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/auth/config` | Public | Returns configured Google Client ID, sandbox availability (`false` in prod), OTP capabilities, CSRF flag. |
| `POST` | `/api/v1/auth/google/nonce` | Public | Issues single-use OIDC cryptographic `nonce` & `state` persisted in `oidc_nonces` (10-min TTL). |
| `GET` | `/api/v1/auth/google/url` | Public | Generates Google OAuth authorization URL (or dev sandbox URL when non-prod & no secret) with allowlisted `redirectUri`. |
| `POST` | `/api/v1/auth/google` | Public | Verifies Google RS256 ID token against Google JWKS, consumes single-use nonce, mints SHA-256 opaque session. |
| `POST` | `/api/v1/auth/google/sandbox-login` | Public (Non-Prod Only) | Dev/preview sandbox login (`403 SANDBOX_DISABLED_IN_PRODUCTION` in `NODE_ENV=production`). |
| `POST` | `/api/v1/auth/register` | Public | Creates account with salted `scrypt` password hash; rejects cross-provider Google takeover (`409`). |
| `POST` | `/api/v1/auth/login` | Public | Verifies `scrypt` password with 5-attempt / 15-min lockout; rotates active sessions on success. |
| `POST` | `/api/v1/auth/password-reset/request` | Public | Anti-enumeration reset initiation (uniform `200` regardless of whether email exists). |
| `POST` | `/api/v1/auth/password-reset/confirm` | Public | Consumes single-use SHA-256 reset token, updates password, revokes all prior sessions. |
| `GET` | `/api/v1/auth/otp/config` & `/api/auth/otp/config` | Public | Public Bangladesh OTP gateway configuration & rate limits. |
| `POST` | `/api/v1/auth/otp/send` & `/api/auth/otp/send` | Public | Issues 6-digit CSPRNG Bangladesh OTP with 60s cooldown & phone/IP limits. |
| `POST` | `/api/v1/auth/otp/verify` & `/api/auth/otp/verify` | Public | Verifies HMAC-SHA256 OTP digest (`timingSafeEqual`, max 5 attempts) and mints session. |
| `GET` | `/api/v1/auth/me` | Optional | Returns authenticated user profile, donor profile, private contact (owner only), role, & `csrfToken`. |
| `POST` | `/api/v1/auth/logout` | Optional | Revokes `login_sessions` record in PostgreSQL and clears `bs_session` cookie. |
| `GET` | `/api/v1/auth/admin-verify` | Bearer/Cookie + CSRF | Verifies admin eligibility & Co-Admin invite lock with 5-attempt brute-force lockout (`429`). |
| `POST` | `/api/v1/auth/session` | Authenticated | Records/rotates explicit login session metadata. |

---

## 2. User Account, Donor Directory & Privacy Vault

| Method | Path | Auth | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/users/me` | Authenticated | Fetches authenticated user's profile, donor listing, own `private_contacts`, and donation history. |
| `PATCH` | `/api/v1/users/me` | Auth + CSRF | Updates display name, blood group, district, or area. |
| `POST` | `/api/v1/users/me/donations` | Auth + CSRF | Logs a completed blood donation and updates 90-day medical cooldown timestamp. |
| `DELETE` | `/api/v1/users/me` | Auth + CSRF | Self-service account, session, donor profile & private contact deletion. |
| `GET` | `/api/v1/donors/search` | Public (Rate-Limited) | Searches `donor_profiles` ONLY (rounded GPS, masked phone hints, paginated `items`). Zero raw PII. |
| `POST` | `/api/v1/donors/profile` | Auth + CSRF | Creates/updates donor profile + `private_contacts` vault (`PUBLIC_OPT_IN`, `REQUEST_ONLY`, `EMERGENCY_VERIFIED_ONLY`, `DND_PRIVATE`). |
| `DELETE` | `/api/v1/donors/:donorUid` | Owner or Admin + CSRF | Deletes donor profile (`403` for non-owners/non-admins). |
| `GET` | `/api/v1/donors/:donorUid/opted-in-contact` | Public/Auth (Rate-Limited) | Reveals opted-in channels **only** when `contactPreference === 'PUBLIC_OPT_IN'` and alerts not paused (`audit_logs` recorded). |
| `GET` | `/api/v1/donors/:donorUid/contact` | Auth (Seeker Grant) | Reveals phone/WhatsApp only if seeker holds an approved, unexpired 24h `contact_requests` grant (`DND_PRIVATE` blocked with `403`). |
| `POST` | `/api/v1/donors/:donorUid/contact-requests` | Auth + CSRF | Sends a consent-gated contact request to a `REQUEST_ONLY` donor. |
| `GET` | `/api/v1/consents` | Authenticated | Lists incoming/outgoing donor contact consent requests. |
| `POST` | `/api/v1/consents/:consentId/respond` | Auth + CSRF (Donor Only) | Donor approves (`24h` expiry) or rejects contact request. |

---

## 3. Emergency SOS Requests, Alerts & Live Donor Trips

| Method | Path | Auth | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/requests` | Public/Auth (Paginated) | Lists blood requests with lifecycle status and responder counts (requester PII redacted unless owner/admin). |
| `POST` | `/api/v1/requests` | Auth + CSRF | Creates verified SOS request in PostgreSQL and notifies nearby eligible donors via WS/SSE. |
| `POST` | `/api/v1/requests/:requestId/respond` | Auth + CSRF | Donor accepts/declines an SOS request; unlocks emergency responder workflow. |
| `POST` | `/api/v1/requests/:requestId/escalate` | Owner/Admin + CSRF | Expands SOS search radius tier without re-spamming already notified donors. |
| `POST` | `/api/v1/requests/:requestId/transition` | Owner/Admin + CSRF | Transitions lifecycle (`FULFILLED`, `CANCELLED`, `EXPIRED`). |
| `DELETE` | `/api/v1/requests/:requestId` | Owner/Admin + CSRF | Removes blood request record. |
| `GET` | `/api/v1/alerts` | Authenticated | Lists emergency alerts targeted to the signed-in donor. |
| `GET` | `/api/v1/notifications` | Authenticated | Lists persisted user notifications. |
| `POST` | `/api/v1/notifications/read` | Auth + CSRF | Marks user notifications read. |
| `GET` | `/api/v1/trips` | Authenticated | Lists active live donor travel trips relevant to participant/requester. |
| `POST` | `/api/v1/trips` | Auth + CSRF | Starts live GPS donor trip linked to an active request. |
| `PATCH` | `/api/v1/trips/:tripId/status` | Auth + CSRF (Participant) | Updates live donor coordinates/ETA or marks arrival/cancellation (`403` for unrelated callers). |
| `POST` | `/api/emergency/dispatch` | Auth + CSRF | Rate-limited SOS dispatch validation & optional Twilio/Webhook SMS dispatch. |
| `POST` | `/api/emergency/escalate` | Auth + CSRF (Author) | Escalates radius tier (max 6 escalations / 15m). |
| `POST` | `/api/emergency/stop` | Auth + CSRF (Author) | Halts active SOS escalation & SMS alerts immediately. |

---

## 4. Hospitals, Blood Banks, Community Chat, Reports & Admin Governance

| Method | Path | Auth | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/hospitals` | Public | Paginated 64-district Bangladesh hospital directory (auto-seeds baseline dataset if empty). |
| `GET` | `/api/v1/inventory` / `/api/v1/blood-inventory` | Public | Live blood unit inventory across registered blood banks. |
| `GET` | `/api/v1/announcements` | Public | Active public health & blood drive announcements. |
| `GET` | `/api/v1/gratitude` / `POST /api/v1/gratitude` | Public / Auth+CSRF | Reads or posts verified donor appreciation notes. |
| `GET` | `/api/v1/chat/community` & `POST` / `react` / `DELETE` | Public read / Auth+CSRF | Public emergency community board with reaction toggles and owner/admin moderation. |
| `GET` / `POST` | `/api/v1/chat/rooms` | Authenticated | Lists or creates direct 1-on-1 donor-seeker chat rooms (strict participant IDOR check). |
| `GET` / `POST` / `DELETE` | `/api/v1/chat/rooms/:roomId/messages` | Auth (Participant Only) | Reads, posts, or deletes messages inside a room (`403` for non-participants). |
| `POST` | `/api/v1/reports` | Auth + CSRF | Submits fraud/safety scam report for admin review. |
| `POST` | `/api/v1/devices/token` | Auth + CSRF | Registers push notification device token for current user. |
| `POST` | `/api/v1/admin/donors/:donorUid/verify` | Admin + CSRF | Marks donor profile verified/unverified. |
| `PUT` / `POST` | `/api/v1/admin/inventory` | Admin + CSRF | Updates blood bank stock counts. |
| `POST` / `DELETE` | `/api/v1/admin/announcements` | Admin + CSRF | Publishes or removes public announcements. |
| `GET` / `POST` / `DELETE` | `/api/v1/admin/reports` | Admin + CSRF | Lists, resolves, or deletes scam/safety reports. |
| `GET` / `POST` / `DELETE` | `/api/v1/admin/users` | Admin + CSRF | Lists users, updates status (`ACTIVE`/`SUSPENDED`/`BANNED`), or deletes accounts. |
| `GET` / `POST` | `/api/v1/admin/admins` / `admin/roles` | Super Admin + CSRF | Grants or revokes Co-Admin / Moderator roles. |
| `GET`/`POST`/`PATCH`/`DELETE` | `/api/v1/admin/invites*` | Super Admin (verify/claim Auth) | Manages cryptographic single/multi-use Co-Admin invite locks. |
| `POST` | `/api/v1/admin/zero-slate-reset` | Super Admin + CSRF | Operational reset of operational records (with audit log entry). |
| `POST` | `/api/v1/admin/notifications/retry` & `requests/expire-stale` | Admin + CSRF | Operational maintenance triggers. |
| `GET` | `/api/v1/admin/audit-logs` | Admin | Paginated immutable `audit_logs` feed. |
| `GET` | `/api/v1/db/health` | Public (Sanitized) | Database readiness, pool latency, cutover mode (never exposes credentials). |
| `GET` | `/api/capabilities` & `/api/app-version` | Public | SMS/Push capability flags and build version payload. |
| `GET` | `/api/audit/summary` | Authenticated | Returns caller's own emergency audit events (all events for Super Admin). |
