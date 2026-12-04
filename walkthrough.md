# Security Summary

**Reviewed Files**: 26
**Issues Resolved**: 6

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| Browser Session Storage & CSRF Enforcement | `src/services/bloodSearchService.ts` | 133 | Web browsers stored the opaque session token in `sessionStorage` and attached it as a `Bearer` header, bypassing session-bound CSRF validation on state-changing requests. | High | Fixed | Restricted `sessionStorage` session persistence strictly to native Capacitor builds (`isNativeCapacitorApp()`), scrubbed legacy browser storage keys on load, and relied on `HttpOnly` cookies + memory-only `X-CSRF-Token` on web. |
| Profile Upsert Database Error Handling | `src/db/repositories/bloodSearchRepo.ts` | 555 | Donor profile registration could raise an unhandled unique email or smart-ID collision error (`23505`) or unchecked SQL length error, returning HTTP 500. | Medium | Fixed | Added pre-upsert collision checks for normalized `users.email` and `donor_profiles.donor_smart_id`, clamped optional text bounds, and added transaction safety. |
| Unmapped SQL Constraint Error Codes | `src/server/neonRoutes.ts` | 328 | PostgreSQL constraint, length, and reference SQLSTATE codes (`23505`, `22001`, `22P02`, `23514`, `23502`, `23503`) fell through to generic HTTP 500 responses. | Medium | Fixed | Mapped SQLSTATE codes cleanly to `409 Conflict` and `400 Validation Error` JSON responses without exposing internal database errors. |
| Unsafe Foreign Key Reference in Abuse Reports | `src/db/repositories/bloodSearchRepo.ts` | 2998 | `POST /api/v1/reports` wrote client-supplied `accusedUid` directly into a foreign-keyed column without verifying user existence and accepted arbitrary category strings. | Medium | Fixed | Allowlisted report categories (`FAKE_DONOR`, `FAKE_REQUEST`, `ILLEGAL_MONEY_DEMAND`, `HARASSMENT`, `OTHER`), validated `accusedUid` and UUID `relatedRequestId` against PostgreSQL before insert, and added admin target moderation. |
| Invalid Security Policy Header Directive | `server.ts` & `vercel.json` | 325 / 48 | `Permissions-Policy` emitted an unrecognized `bluetooth=()` token, triggering browser policy parser warnings. | Low | Fixed | Removed `bluetooth=()` from both Express middleware (`server.ts`) and Vercel edge headers (`vercel.json`). |
| Build & Dev CLI Dependency Advisories | `package.json` / `bun.lock` | — | Dependency audit flagged transitive advisories in local build/migration CLI tooling (`esbuild`, `glob`, `minimatch`, `node-tar` via `drizzle-kit`, `tsx`, `vite`, `@capacitor/cli`); zero runtime React/Express advisories exist. | Low | Verified Safe (Dev/Build Only) | Confirmed vulnerable packages are absent from the Vercel runtime production bundle and runtime API handlers. |

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| Passwords & Sessions | `src/server/authAndSessionService.ts` | Passwords use salted `scrypt` (`N=16384`) with constant-time verification; opaque `bs_sess_*` tokens and CSRF tokens are stored as SHA-256 hashes in PostgreSQL `login_sessions`. |
| Google OIDC Authentication | `src/server/authAndSessionService.ts` | Verifies RS256 signatures against Google JWKS, `iss`, `aud`, expiry, and single-use `oidc_nonces` replay protection. |
| Private Contact Isolation (PII) | `src/db/repositories/bloodSearchRepo.ts` | Raw mobile numbers, WhatsApp, and street addresses live exclusively in `private_contacts` and are never joined into public donor search queries; unmasked contacts require opt-in consent or approved contact requests. |
| Raster Avatar & Attachment Validation | `src/db/repositories/bloodSearchRepo.ts` | Accepts HTTPS URLs or strict PNG/JPEG/WEBP base64 images verified by binary magic bytes; SVG, HTML, and script data URIs are blocked. |
| Parameterized Database Queries & XSS Defense | `src/db/repositories/bloodSearchRepo.ts` & `server.ts` | Uses Drizzle ORM parameterized queries throughout, enforces strict Content Security Policy headers, and blocks `__proto__`/constructor keys and null bytes on API input. |
| Distributed Rate Limiting | `src/server/neonRoutes.ts` | Enforces PostgreSQL-backed per-IP/user rate limits on auth, registration, profile updates, and abuse reports. |

---

## PoC Verification

### 1. Web Session Token Storage & CSRF Bypass Prevention

#### Summary
| Field | Value |
|---|---|
| Issue Type | Client-Side Session Exposure & CSRF Check Bypass on Web |
| Impact | High |
| Affected File | `src/services/bloodSearchService.ts:133-166` |
| Test Scenario | Sign in via a standard desktop/mobile browser (`!isNativeCapacitorApp()`), reload the page, and submit `POST /api/v1/donors/profile` with vs without `X-CSRF-Token`. |

#### How It Was Fixed
Restricted `sessionStorage` token caching (`bloodsearch_native_opaque_session_v1`) exclusively to native Capacitor environments (`isNativeCapacitorApp()`). On web browsers, any legacy `sessionStorage` or `localStorage` token keys are actively deleted, so web requests authenticate strictly via the `HttpOnly` `bs_session` cookie paired with the memory-scoped `X-CSRF-Token` header fetched from `/api/v1/auth/me?refreshCsrf=1`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | User signs in on web; server issues `bs_session` `HttpOnly` cookie and JSON `{ csrfToken, sessionToken }`. | Cookie set in browser jar |
| 2 | `persistSessionTokens` (`src/services/bloodSearchService.ts:151`) checks `isNativeCapacitorApp()` (`false`), stores `csrfToken` in module memory only, and invokes `scrubLegacyBrowserTokenStorage()` (`line 121`). | Zero tokens written to `sessionStorage` or `localStorage` |
| 3 | Any cross-site POST without matching `X-CSRF-Token` hits `verifyRequestSession` (`src/server/authAndSessionService.ts:1163`) with `authTransport === 'COOKIE'`. | **Rejected with HTTP 403 `CSRF_TOKEN_MISSING`** |

#### Conclusion
**Fix Verified** - Web browsers no longer expose session tokens to `sessionStorage` or attach `Authorization: Bearer` headers that would skip CSRF validation.

---

### 2. Abuse Report Foreign Key Safety & Category Allowlisting

#### Summary
| Field | Value |
|---|---|
| Issue Type | Unvalidated Category & Foreign-Key Exception Vector |
| Impact | Medium |
| Affected File | `src/db/repositories/bloodSearchRepo.ts:2980-3030` |
| Test Scenario | Authenticated caller sends `POST /api/v1/reports` with a non-existent `accusedUid: "non_existent_id"`, malformed `relatedRequestId: "not-a-uuid"`, and custom `category: "<script>alert(1)</script>"`. |

#### How It Was Fixed
Added strict allowlists (`VALID_REPORT_CATEGORIES`, `VALID_REPORT_TARGET_TYPES`), UUID format checking plus existence verification against `blood_requests` for `relatedRequestId`, and `users` existence lookup before setting `accused_uid`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Payload arrives at `POST /api/v1/reports` (`src/server/neonRoutes.ts:2186`) after auth, CSRF, and rate-limit checks. | Authenticated actor passed to `createScamReportTx` |
| 2 | `createScamReportTx` (`src/db/repositories/bloodSearchRepo.ts:2994`) normalizes `category` against `VALID_REPORT_CATEGORIES` (`'OTHER'`), ignores non-UUID `relatedRequestId`, and queries `users` before binding `accusedUid`. | Unknown UID/UUID safely set to `null`; `accusedName` sanitized |
| 3 | `INSERT INTO reports` completes cleanly without FK violation (`23503`) or malformed UUID error (`22P02`). | **Handled Safely (`201 Created`)** |

#### Conclusion
**Fix Verified** - Report submissions safely validate target references and category values without exposing database constraint errors.

---

### 3. Donor Profile Upsert Email/Smart-ID Collision Resilience

#### Summary
| Field | Value |
|---|---|
| Issue Type | Unhandled Unique Constraint Violation During Profile Upsert |
| Impact | Medium |
| Affected File | `src/db/repositories/bloodSearchRepo.ts:565-605` & `src/server/neonRoutes.ts:328-355` |
| Test Scenario | User already owning `users` row A with `email = "donor@example.com"` signs in under `uid` B with the same normalized email and submits `POST /api/v1/donors/profile` with an uploaded raster PNG avatar. |

#### How It Was Fixed
Inside `upsertUserAndDonorProfileTx`, the transaction checks whether another `uid` already owns `safeUserEmail` or `donorSmartId` before executing `INSERT ... ON CONFLICT DO UPDATE`, and `handleRouteError` maps residual `23505` / `22001` / `22P02` SQLSTATE errors to `409` / `400`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | `POST /api/v1/donors/profile` validates raster PNG magic bytes (`validateSafeImageDataUrl`) and field lengths. | Validated profile inputs enter transaction |
| 2 | Collision guard (`src/db/repositories/bloodSearchRepo.ts:567-588`) detects existing `users.email` on another `uid` and clears `safeUserEmail` on the secondary row, while deduplicating `donorSmartId` if matched. | Unique index conflict avoided |
| 3 | `users`, `donor_profiles`, `private_contacts`, `user_consents`, and `audit_logs` commit atomically. | **Saved Safely (`201 Created`)** |

#### Conclusion
**Fix Verified** - Valid donor profile updates with uploaded avatars persist cleanly without unique constraint HTTP 500 failures.
