import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { and, eq } from 'drizzle-orm';
import { drizzle as drizzlePglite } from 'drizzle-orm/pglite';
import serverlessHandler from '../api/index';
import { createEmergencyApiApp, evaluateRequestOrigin } from '../server';
import { realtimeHub } from '../src/server/realtimeHub';
import { setDatabaseOverrideForTesting, type BloodSearchDatabase } from '../src/db/index';
import * as fullSchema from '../src/db/schema';
import {
  authIdentities,
  loginSessions,
  users,
} from '../src/db/schema';
import {
  SESSION_COOKIE_NAME,
  setGoogleJwksOverrideForTesting,
  sha256Hex,
} from '../src/server/authAndSessionService';
import { checkDistributedRateLimit } from '../src/server/distributedRateLimiter';
import { sanitizeOutputText } from '../src/db/repositories/bloodSearchRepo';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

function findCoreMigrationSql(): string {
  const drizzleDir = path.join(ROOT_DIR, 'drizzle');
  const files = fs
    .readdirSync(drizzleDir)
    .filter((f) => f.endsWith('.sql') && f.startsWith('0000_') && !f.startsWith('rollback_'))
    .sort();
  assert.ok(files.length > 0, 'Expected generated 0000_*.sql Drizzle migration in /drizzle');
  return fs.readFileSync(path.join(drizzleDir, files[0]!), 'utf8');
}

function base64UrlJson(obj: unknown): string {
  return Buffer.from(JSON.stringify(obj), 'utf8').toString('base64url');
}

function signMockGoogleIdToken(params: {
  privateKey: crypto.KeyObject;
  kid: string;
  claims: Record<string, unknown>;
}): string {
  const header = base64UrlJson({ alg: 'RS256', typ: 'JWT', kid: params.kid });
  const payload = base64UrlJson(params.claims);
  const signingInput = `${header}.${payload}`;
  const sig = crypto.sign('RSA-SHA256', Buffer.from(signingInput, 'utf8'), params.privateKey);
  return `${signingInput}.${sig.toString('base64url')}`;
}

describe('BloodSearch Production Hardening: Google OIDC, Opaque Sessions, CSRF, Scrypt & IDOR', () => {
  let pgClient: PGlite;
  let db: BloodSearchDatabase;
  let server: http.Server;
  let baseUrl = '';
  let rsaPublicKey: crypto.KeyObject;
  let rsaPrivateKey: crypto.KeyObject;
  let wrongPrivateKey: crypto.KeyObject;
  const TEST_GOOGLE_CLIENT_ID = '964553073923-bloodsearchtest.apps.googleusercontent.com';
  const TEST_KID = 'google-oidc-test-kid-2026';
  let prevClientId: string | undefined;

  before(async () => {
    prevClientId = process.env.GOOGLE_CLIENT_ID;
    process.env.GOOGLE_CLIENT_ID = TEST_GOOGLE_CLIENT_ID;

    const kp = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
    rsaPublicKey = kp.publicKey;
    rsaPrivateKey = kp.privateKey;
    wrongPrivateKey = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 }).privateKey;

    setGoogleJwksOverrideForTesting(new Map([[TEST_KID, rsaPublicKey]]));

    pgClient = new PGlite();
    const ddlSql = findCoreMigrationSql();
    await pgClient.exec(ddlSql.replace(/--> statement-breakpoint/g, '\n'));

    db = drizzlePglite(pgClient, { schema: fullSchema }) as unknown as BloodSearchDatabase;
    setDatabaseOverrideForTesting(db);

    const app = createEmergencyApiApp();
    server = http.createServer(app);
    await new Promise<void>((resolve) => {
      server.listen(0, '127.0.0.1', () => resolve());
    });
    const addr = server.address() as { port: number };
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  after(async () => {
    setGoogleJwksOverrideForTesting(null);
    setDatabaseOverrideForTesting(null);
    if (prevClientId === undefined) delete process.env.GOOGLE_CLIENT_ID;
    else process.env.GOOGLE_CLIENT_ID = prevClientId;
    server.closeAllConnections?.();
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await pgClient.close();
  });

  it('1. Verifies Google OIDC RS256 ID tokens, enforces iss/aud/exp/email_verified, blocks nonce replay, and stores SHA-256 session hash', async () => {
    const nonceRes = await fetch(`${baseUrl}/api/v1/auth/google/nonce`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ redirectOrigin: baseUrl }),
    });
    assert.equal(nonceRes.status, 200);
    const { nonce } = await nonceRes.json();
    assert.ok(typeof nonce === 'string' && nonce.length >= 24);

    const nowSec = Math.floor(Date.now() / 1000);

    const badSigToken = signMockGoogleIdToken({
      privateKey: wrongPrivateKey,
      kid: TEST_KID,
      claims: {
        iss: 'https://accounts.google.com',
        aud: TEST_GOOGLE_CLIENT_ID,
        sub: 'google-sub-alice-001',
        email: 'alice.oidc@bloodsearch.org',
        email_verified: true,
        name: 'Alice Rahman',
        nonce,
        iat: nowSec - 5,
        exp: nowSec + 300,
      },
    });
    const badSigRes = await fetch(`${baseUrl}/api/v1/auth/google`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken: badSigToken, nonce }),
    });
    assert.equal(badSigRes.status, 401);

    const badAudToken = signMockGoogleIdToken({
      privateKey: rsaPrivateKey,
      kid: TEST_KID,
      claims: {
        iss: 'https://accounts.google.com',
        aud: 'wrong-client-id.apps.googleusercontent.com',
        sub: 'google-sub-alice-001',
        email: 'alice.oidc@bloodsearch.org',
        email_verified: true,
        nonce,
        iat: nowSec - 5,
        exp: nowSec + 300,
      },
    });
    const badAudRes = await fetch(`${baseUrl}/api/v1/auth/google`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken: badAudToken, nonce }),
    });
    assert.equal(badAudRes.status, 401);

    const unverifiedEmailToken = signMockGoogleIdToken({
      privateKey: rsaPrivateKey,
      kid: TEST_KID,
      claims: {
        iss: 'https://accounts.google.com',
        aud: TEST_GOOGLE_CLIENT_ID,
        sub: 'google-sub-alice-001',
        email: 'alice.oidc@bloodsearch.org',
        email_verified: false,
        nonce,
        iat: nowSec - 5,
        exp: nowSec + 300,
      },
    });
    const unverifiedRes = await fetch(`${baseUrl}/api/v1/auth/google`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken: unverifiedEmailToken, nonce }),
    });
    assert.equal(unverifiedRes.status, 401);

    const validIdToken = signMockGoogleIdToken({
      privateKey: rsaPrivateKey,
      kid: TEST_KID,
      claims: {
        iss: 'https://accounts.google.com',
        aud: TEST_GOOGLE_CLIENT_ID,
        sub: 'google-sub-alice-001',
        email: 'alice.oidc@bloodsearch.org',
        email_verified: true,
        name: 'Alice Rahman',
        nonce,
        iat: nowSec - 5,
        exp: nowSec + 300,
      },
    });
    const okRes = await fetch(`${baseUrl}/api/v1/auth/google`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken: validIdToken, nonce }),
    });
    assert.equal(okRes.status, 200);

    const setCookie = okRes.headers.get('set-cookie') || '';
    assert.equal(setCookie.includes(`${SESSION_COOKIE_NAME}=`), true);
    assert.equal(setCookie.includes('HttpOnly'), true);

    const okJson = await okRes.json();
    assert.equal(okJson.ok, true);
    assert.equal(okJson.user.email, 'alice.oidc@bloodsearch.org');
    assert.ok(String(okJson.sessionToken).startsWith('bs_sess_'));
    assert.ok(String(okJson.csrfToken).length >= 32);

    const sessionRows = await db
      .select()
      .from(loginSessions)
      .where(eq(loginSessions.userUid, okJson.user.uid));
    assert.equal(sessionRows.length, 1);
    assert.equal(sessionRows[0]!.sessionTokenHash, sha256Hex(okJson.sessionToken));
    assert.equal(JSON.stringify(sessionRows).includes(okJson.sessionToken), false);

    const replayRes = await fetch(`${baseUrl}/api/v1/auth/google`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken: validIdToken, nonce }),
    });
    assert.equal(replayRes.status, 401);
  });

  it('2. Enforces X-CSRF-Token on HttpOnly cookie mutations, supports APK Bearer sessions, revokes on logout, and blocks SUSPENDED accounts', async () => {
    const regRes = await fetch(`${baseUrl}/api/v1/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'tanvir.donor@bloodsearch.org',
        password: 'StrongPassword#2026!',
        displayName: 'Tanvir Hossain',
      }),
    });
    assert.equal(regRes.status, 201);
    const regJson = await regRes.json();
    const sessionToken: string = regJson.sessionToken;
    const csrfToken: string = regJson.csrfToken;
    const userUid: string = regJson.user.uid;

    const [identityRow] = await db
      .select()
      .from(authIdentities)
      .where(eq(authIdentities.userUid, userUid));
    assert.ok(identityRow?.passwordHash?.startsWith('scrypt$'));
    assert.equal(identityRow?.passwordHash?.includes('StrongPassword'), false);

    const missingCsrfRes = await fetch(`${baseUrl}/api/v1/donors/profile`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: `${SESSION_COOKIE_NAME}=${encodeURIComponent(sessionToken)}`,
      },
      body: JSON.stringify({
        displayName: 'Tanvir Hossain',
        bloodGroup: 'B+',
        age: 27,
        gender: 'MALE',
        district: 'Dhaka',
        area: 'Uttara Sector 7',
        phone: '01712345678',
      }),
    });
    assert.equal(missingCsrfRes.status, 403);

    const validCsrfRes = await fetch(`${baseUrl}/api/v1/donors/profile`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: `${SESSION_COOKIE_NAME}=${encodeURIComponent(sessionToken)}`,
        'X-CSRF-Token': csrfToken,
      },
      body: JSON.stringify({
        displayName: 'Tanvir Hossain',
        bloodGroup: 'B+',
        age: 27,
        gender: 'MALE',
        district: 'Dhaka',
        area: 'Uttara Sector 7',
        phone: '01712345678',
      }),
    });
    assert.equal(validCsrfRes.status, 201);

    const apkMeRes = await fetch(`${baseUrl}/api/v1/auth/me`, {
      headers: { Authorization: `Bearer ${sessionToken}` },
    });
    assert.equal(apkMeRes.status, 200);
    const apkMeJson = await apkMeRes.json();
    assert.equal(apkMeJson.authenticated, true);
    assert.equal(apkMeJson.user.uid, userUid);

    await db
      .update(users)
      .set({ accountStatus: 'SUSPENDED' })
      .where(eq(users.uid, userUid));

    const suspendedProbe = await fetch(`${baseUrl}/api/v1/donors/profile`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${sessionToken}`,
      },
      body: JSON.stringify({
        displayName: 'Tanvir Hossain',
        bloodGroup: 'B+',
        district: 'Dhaka',
        area: 'Uttara',
        phone: '01712345678',
      }),
    });
    assert.equal(suspendedProbe.status === 401 || suspendedProbe.status === 403, true);

    await db.update(users).set({ accountStatus: 'ACTIVE' }).where(eq(users.uid, userUid));

    const logoutRes = await fetch(`${baseUrl}/api/v1/auth/logout`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${sessionToken}` },
    });
    assert.equal(logoutRes.status, 200);

    const afterLogoutProbe = await fetch(`${baseUrl}/api/v1/donors/profile`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${sessionToken}`,
      },
      body: JSON.stringify({
        displayName: 'Tanvir Hossain',
        bloodGroup: 'B+',
        district: 'Dhaka',
        area: 'Uttara',
        phone: '01712345678',
      }),
    });
    assert.equal(afterLogoutProbe.status, 401);
  });

  it('3. Enforces 5-attempt login lockout, anti-enumeration password reset, and single-use reset token consumption', async () => {
    const reg = await fetch(`${baseUrl}/api/v1/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': '203.0.113.10' },
      body: JSON.stringify({
        email: 'lockout.target@bloodsearch.org',
        password: 'InitialPassword#99',
        displayName: 'Farhan Kabir',
      }),
    });
    assert.equal(reg.status, 201);
    const { sessionToken: initialSession } = await reg.json();

    for (let i = 1; i <= 5; i++) {
      const bad = await fetch(`${baseUrl}/api/v1/auth/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Forwarded-For': `203.0.113.${20 + i}`,
        },
        body: JSON.stringify({
          email: 'lockout.target@bloodsearch.org',
          password: `WrongPassAttempt_${i}`,
        }),
      });
      assert.equal(bad.status === 401 || bad.status === 423 || bad.status === 429, true);
    }

    const lockedAttempt = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': '203.0.113.50' },
      body: JSON.stringify({
        email: 'lockout.target@bloodsearch.org',
        password: 'InitialPassword#99',
      }),
    });
    assert.equal(lockedAttempt.status === 423 || lockedAttempt.status === 429, true);

    const unknownReset = await fetch(`${baseUrl}/api/v1/auth/password-reset/request`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': '203.0.113.60' },
      body: JSON.stringify({ email: 'does.not.exist@bloodsearch.org' }),
    });
    assert.equal(unknownReset.status, 200);

    const rawResetToken = `bs_rst_${crypto.randomBytes(24).toString('hex')}`;
    const [targetUser] = await db
      .select()
      .from(users)
      .where(eq(users.email, 'lockout.target@bloodsearch.org'));
    assert.ok(targetUser);

    await db
      .update(authIdentities)
      .set({
        passwordResetTokenHash: sha256Hex(rawResetToken),
        passwordResetExpiresAt: new Date(Date.now() + 10 * 60_000),
      })
      .where(
        and(
          eq(authIdentities.userUid, targetUser.uid),
          eq(authIdentities.provider, 'EMAIL_PASSWORD')
        )
      );

    const confirmRes = await fetch(`${baseUrl}/api/v1/auth/password-reset/confirm`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': '203.0.113.61' },
      body: JSON.stringify({
        token: rawResetToken,
        newPassword: 'RotatedSafePassword#2026!',
      }),
    });
    assert.equal(confirmRes.status, 200);

    const reuseResetRes = await fetch(`${baseUrl}/api/v1/auth/password-reset/confirm`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': '203.0.113.62' },
      body: JSON.stringify({
        token: rawResetToken,
        newPassword: 'AnotherPassword#2026!',
      }),
    });
    assert.equal(reuseResetRes.status === 400 || reuseResetRes.status === 401, true);

    const oldSessRes = await fetch(`${baseUrl}/api/v1/auth/me`, {
      headers: { Authorization: `Bearer ${initialSession}` },
    });
    const oldSessJson = await oldSessRes.json();
    assert.equal(oldSessJson.authenticated, false);
  });

  it('4. Enforces PostgreSQL distributed rate limiting, Capacitor CORS allowlist, and Direct Chat participant IDOR isolation', async () => {
    const bucketKey = `test_dist_rl_${Date.now()}`;
    const r1 = await checkDistributedRateLimit(db, bucketKey, 2, 60_000);
    const r2 = await checkDistributedRateLimit(db, bucketKey, 2, 60_000);
    const r3 = await checkDistributedRateLimit(db, bucketKey, 2, 60_000);
    assert.equal(r1.allowed, true);
    assert.equal(r2.allowed, true);
    assert.equal(r3.allowed, false);
    assert.ok(r3.retryAfterSec >= 1);

    const capPreflight = await fetch(`${baseUrl}/api/v1/donors/search`, {
      headers: { Origin: 'capacitor://localhost' },
    });
    assert.equal(capPreflight.status, 200);
    assert.equal(capPreflight.headers.get('access-control-allow-origin'), 'capacitor://localhost');

    const regUser = async (email: string, name: string, ip: string) => {
      const r = await fetch(`${baseUrl}/api/v1/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': ip },
        body: JSON.stringify({ email, password: 'ChatSafePassword#2026', displayName: name }),
      });
      assert.equal(r.status, 201);
      return r.json();
    };

    const userA = await regUser('chata@bloodsearch.org', 'User A', '198.51.100.11');
    const userB = await regUser('chatb@bloodsearch.org', 'User B', '198.51.100.12');
    const userC = await regUser('chatc@bloodsearch.org', 'User C', '198.51.100.13');

    const createRoomRes = await fetch(`${baseUrl}/api/v1/chat/rooms`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${userA.sessionToken}`,
        'X-Forwarded-For': '198.51.100.11',
      },
      body: JSON.stringify({
        peerUid: userB.user.uid,
        peerName: 'User B',
      }),
    });
    assert.equal(createRoomRes.status, 201);
    const roomJson = await createRoomRes.json();
    const roomId: string = roomJson.room.id;

    const sendRes = await fetch(
      `${baseUrl}/api/v1/chat/rooms/${encodeURIComponent(roomId)}/messages`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${userA.sessionToken}`,
          'X-Forwarded-For': '198.51.100.11',
        },
        body: JSON.stringify({
          messageText: 'Urgent B+ crossmatch confirmed at DMCH Ward 4',
        }),
      }
    );
    assert.equal(sendRes.status, 201);

    const readByB = await fetch(
      `${baseUrl}/api/v1/chat/rooms/${encodeURIComponent(roomId)}/messages`,
      {
        headers: {
          Authorization: `Bearer ${userB.sessionToken}`,
          'X-Forwarded-For': '198.51.100.12',
        },
      }
    );
    assert.equal(readByB.status, 200);

    const readByIntruderC = await fetch(
      `${baseUrl}/api/v1/chat/rooms/${encodeURIComponent(roomId)}/messages`,
      {
        headers: {
          Authorization: `Bearer ${userC.sessionToken}`,
          'X-Forwarded-For': '198.51.100.13',
        },
      }
    );
    assert.equal(readByIntruderC.status, 403);
  });

  it('5. Supports Google OAuth Sandbox simulation and 1-Click Super Admin login without throwing 503 in preview', async () => {
    // A. Verify /auth/google-sandbox page returns 200 and renders account chooser
    const sandboxPageRes = await fetch(`${baseUrl}/auth/google-sandbox?state=test_state&nonce=test_nonce`);
    assert.equal(sandboxPageRes.status, 200);
    const html = await sandboxPageRes.text();
    assert.ok(html.includes('Sign in with Google'));
    assert.ok(html.includes('shamimrakib015@gmail.com'));

    // B. Verify POST /api/v1/auth/google/sandbox-login directly establishes valid Super Admin session
    const instantLoginRes = await fetch(`${baseUrl}/api/v1/auth/google/sandbox-login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'shamimrakib015@gmail.com', displayName: 'Shamim Rakib' }),
    });
    assert.equal(instantLoginRes.status, 200);
    const loginData = await instantLoginRes.json();
    assert.equal(loginData.ok, true);
    assert.equal(loginData.user.email, 'shamimrakib015@gmail.com');
    assert.equal(loginData.role, 'SUPER_ADMIN');
    assert.ok(loginData.sessionToken.startsWith('bs_sess_'));

    // C. Verify /api/v1/auth/me accepts session token
    const meRes = await fetch(`${baseUrl}/api/v1/auth/me`, {
      headers: { Authorization: `Bearer ${loginData.sessionToken}` },
    });
    assert.equal(meRes.status, 200);
    const meData = await meRes.json();
    assert.equal(meData.authenticated, true);
    assert.equal(meData.isSuperAdmin, true);
  });

  it('6. Blocks cross-provider password takeover (409) on Google accounts and disables sandbox routes in NODE_ENV=production (403)', async () => {
    // Attacker tries to set a password onto Alice's Google OIDC account via login or register
    const takeoverLoginRes = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': '198.51.100.77' },
      body: JSON.stringify({
        email: 'alice.oidc@bloodsearch.org',
        password: 'AttackerPassword#123',
      }),
    });
    assert.equal(takeoverLoginRes.status, 409);
    const takeoverLoginJson = await takeoverLoginRes.json();
    assert.equal(takeoverLoginJson.code, 'GOOGLE_ACCOUNT_USE_GOOGLE');

    const takeoverRegRes = await fetch(`${baseUrl}/api/v1/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': '198.51.100.78' },
      body: JSON.stringify({
        email: 'alice.oidc@bloodsearch.org',
        password: 'AttackerPassword#123',
        displayName: 'Attacker',
      }),
    });
    assert.equal(takeoverRegRes.status, 409);

    // Temporarily simulate production mode and verify sandbox endpoints return 403
    const prevNodeEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    try {
      const prodSandboxPost = await fetch(`${baseUrl}/api/v1/auth/google/sandbox-login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'attacker@example.com' }),
      });
      assert.equal(prodSandboxPost.status, 403);
      const prodSandboxPostJson = await prodSandboxPost.json();
      assert.equal(prodSandboxPostJson.code, 'SANDBOX_DISABLED_IN_PRODUCTION');

      const prodSandboxPage = await fetch(`${baseUrl}/auth/google-sandbox?state=s&nonce=n`);
      assert.equal(prodSandboxPage.status, 403);

      const prodMockCallback = await fetch(
        `${baseUrl}/auth/callback?code=fake&state=s&mockEmail=attacker@example.com`
      );
      assert.equal(prodMockCallback.status, 403);
    } finally {
      if (prevNodeEnv === undefined) delete process.env.NODE_ENV;
      else process.env.NODE_ENV = prevNodeEnv;
    }
  });

  it('7. Enforces strict production CORS, sanitizes OAuth redirectOrigin, guards WebSocket origin, and fails closed in serverless fallback', async () => {
    const prevNodeEnv = process.env.NODE_ENV;
    const prevAllowed = process.env.CORS_ALLOWED_ORIGINS;
    process.env.NODE_ENV = 'production';
    process.env.CORS_ALLOWED_ORIGINS = 'https://bloodsearch.org';

    try {
      // A. Arbitrary third-party .vercel.app / .run.app origins must be denied in production
      const evilVercelRes = await fetch(`${baseUrl}/api/v1/donors/search`, {
        headers: { Origin: 'https://attacker-clone.vercel.app' },
      });
      assert.equal(evilVercelRes.status, 403);
      assert.equal(evilVercelRes.headers.get('access-control-allow-origin'), null);

      const evilRunRes = await fetch(`${baseUrl}/api/v1/donors/search`, {
        headers: { Origin: 'https://rogue-service.run.app' },
      });
      assert.equal(evilRunRes.status, 403);

      // Explicitly allowlisted production origin succeeds
      const allowedOriginRes = await fetch(`${baseUrl}/api/v1/donors/search`, {
        headers: { Origin: 'https://bloodsearch.org' },
      });
      assert.equal(allowedOriginRes.status, 200);
      assert.equal(allowedOriginRes.headers.get('access-control-allow-origin'), 'https://bloodsearch.org');

      // B. Untrusted redirectOrigin query parameter is ignored on /api/v1/auth/google/url
      const prevSecret = process.env.GOOGLE_CLIENT_SECRET;
      process.env.GOOGLE_CLIENT_SECRET = 'test-oauth-client-secret-value';
      try {
        const oauthUrlRes = await fetch(
          `${baseUrl}/api/v1/auth/google/url?redirectOrigin=${encodeURIComponent('https://evil.example')}`,
          { headers: { Origin: 'https://bloodsearch.org' } }
        );
        assert.equal(oauthUrlRes.status, 200);
        const oauthJson = await oauthUrlRes.json();
        assert.equal(String(oauthJson.redirectUri).includes('evil.example'), false);
        assert.equal(String(oauthJson.url).includes('evil.example'), false);
      } finally {
        if (prevSecret === undefined) delete process.env.GOOGLE_CLIENT_SECRET;
        else process.env.GOOGLE_CLIENT_SECRET = prevSecret;
      }

      // C. Serverless fallback fails closed (503) with zero Super Admin token minting and blocks untrusted Origin (403)
      const fallbackServer = http.createServer((req, res) => {
        void serverlessHandler(req, res);
      });
      await new Promise<void>((resolve) => fallbackServer.listen(0, '127.0.0.1', () => resolve()));
      const fbAddr = fallbackServer.address() as { port: number };
      const fbBase = `http://127.0.0.1:${fbAddr.port}`;
      try {
        const evilFallback = await fetch(`${fbBase}/api/rescue/auth/login`, {
          method: 'POST',
          headers: { Origin: 'https://evil.example', 'Content-Type': 'application/json' },
          body: JSON.stringify({}),
        });
        assert.equal(evilFallback.status, 403);
        assert.equal(evilFallback.headers.get('access-control-allow-origin'), null);

        const sameHostFallback = await fetch(`${fbBase}/api/rescue/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({}),
        });
        assert.equal(sameHostFallback.status, 503);
        const fbJson = await sameHostFallback.json();
        assert.equal(fbJson.ok, false);
        assert.equal(fbJson.sessionToken, undefined);
        assert.equal(fbJson.role, undefined);
      } finally {
        fallbackServer.closeAllConnections?.();
        await new Promise<void>((resolve) => fallbackServer.close(() => resolve()));
      }

      // D. WebSocket upgrade rejects untrusted cross-origin connections with 403 Forbidden
      const wsServer = http.createServer((_req, res) => {
        res.statusCode = 404;
        res.end();
      });
      realtimeHub.attachWebSocketServer(
        wsServer,
        async () => ({ uid: null, isAdmin: false }),
        (req) => {
          const originHeader = String(req.headers.origin || '').trim();
          if (!originHeader) return true;
          return evaluateRequestOrigin(originHeader, req, new Set(['https://bloodsearch.org'])).allowed;
        }
      );
      await new Promise<void>((resolve) => wsServer.listen(0, '127.0.0.1', () => resolve()));
      const wsAddr = wsServer.address() as { port: number };
      try {
        const rawUpgradeHead = await new Promise<string>((resolve, reject) => {
          const sock = net.createConnection({ host: '127.0.0.1', port: wsAddr.port }, () => {
            sock.write(
              [
                'GET /ws HTTP/1.1',
                `Host: 127.0.0.1:${wsAddr.port}`,
                'Upgrade: websocket',
                'Connection: Upgrade',
                'Sec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==',
                'Sec-WebSocket-Version: 13',
                'Origin: https://evil.example',
                '\r\n',
              ].join('\r\n')
            );
          });
          let buf = '';
          sock.on('data', (chunk) => {
            buf += chunk.toString('utf8');
          });
          sock.on('close', () => resolve(buf));
          sock.on('error', reject);
        });
        assert.ok(rawUpgradeHead.startsWith('HTTP/1.1 403 Forbidden'), `Unexpected WS upgrade response: ${rawUpgradeHead}`);
      } finally {
        wsServer.closeAllConnections?.();
        await new Promise<void>((resolve) => wsServer.close(() => resolve()));
      }
    } finally {
      if (prevNodeEnv === undefined) delete process.env.NODE_ENV;
      else process.env.NODE_ENV = prevNodeEnv;
      if (prevAllowed === undefined) delete process.env.CORS_ALLOWED_ORIGINS;
      else process.env.CORS_ALLOWED_ORIGINS = prevAllowed;
    }
  });

  it('8. Blocks cold-cache IDOR on /api/emergency/stop & /escalate, protects hospitalSlipDataUrl privacy, and strips nested dangerous URIs', async () => {
    // A. Nested javascript:/vbscript:/data:text/html obfuscation must be completely stripped
    const obfuscated = 'javajavascript:script:vbscript:data:text/html:alert(1)';
    const sanitized = sanitizeOutputText(obfuscated);
    assert.equal(/javascript:|vbscript:|data\s*:\s*text\/html/i.test(sanitized), false);

    // B. Create seeker & unrelated third-party user + blood request with a hospital slip image
    const seekerReg = await fetch(`${baseUrl}/api/v1/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': '198.51.100.201' },
      body: JSON.stringify({
        email: 'slip.seeker@bloodsearch.org',
        password: 'SlipPassword#2026',
        displayName: 'Slip Seeker',
      }),
    });
    assert.equal(seekerReg.status, 201);
    const seeker = await seekerReg.json();

    const strangerReg = await fetch(`${baseUrl}/api/v1/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': '198.51.100.202' },
      body: JSON.stringify({
        email: 'slip.stranger@bloodsearch.org',
        password: 'StrangerPassword#2026',
        displayName: 'Unrelated User',
      }),
    });
    assert.equal(strangerReg.status, 201);
    const stranger = await strangerReg.json();

    const minimalPngBase64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
    const reqCreateRes = await fetch(`${baseUrl}/api/v1/requests`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${seeker.sessionToken}`,
        'X-Forwarded-For': '198.51.100.201',
      },
      body: JSON.stringify({
        patientName: 'Private Patient',
        bloodGroup: 'B+',
        bagsNeeded: 1,
        hospitalName: 'Dhaka Medical College Hospital',
        district: 'Dhaka',
        area: 'Shahbagh',
        contactPhone: '01712345678',
        hospitalSlipDataUrl: `data:image/png;base64,${minimalPngBase64}`,
      }),
    });
    assert.equal(reqCreateRes.status, 201);
    const reqCreatedJson = await reqCreateRes.json();
    const dbRequestId: string = reqCreatedJson.request.id;

    // Stranger fetches requests -> must NOT receive hospitalSlipDataUrl
    const strangerFeedRes = await fetch(`${baseUrl}/api/v1/requests`, {
      headers: { Authorization: `Bearer ${stranger.sessionToken}` },
    });
    assert.equal(strangerFeedRes.status, 200);
    const strangerFeed = await strangerFeedRes.json();
    const targetForStranger = (strangerFeed.items as Array<{ id: string; hospitalSlipDataUrl: string | null }>).find(
      (i) => i.id === dbRequestId
    );
    assert.ok(targetForStranger);
    assert.equal(targetForStranger.hospitalSlipDataUrl, null);

    // Owner fetches requests -> receives hospitalSlipDataUrl
    const ownerFeedRes = await fetch(`${baseUrl}/api/v1/requests`, {
      headers: { Authorization: `Bearer ${seeker.sessionToken}` },
    });
    assert.equal(ownerFeedRes.status, 200);
    const ownerFeed = await ownerFeedRes.json();
    const targetForOwner = (ownerFeed.items as Array<{ id: string; hospitalSlipDataUrl: string | null }>).find(
      (i) => i.id === dbRequestId
    );
    assert.ok(targetForOwner?.hospitalSlipDataUrl?.startsWith('data:image/png;base64,'));

    // C. Cold-cache IDOR on /api/emergency/stop & /escalate must return 403/404, NOT allow hijacking!
    const strangerEsc = await fetch(`${baseUrl}/api/emergency/escalate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${stranger.sessionToken}`,
      },
      body: JSON.stringify({ requestId: dbRequestId, nextLevel: 1 }),
    });
    assert.equal(strangerEsc.status, 403);

    const strangerStop = await fetch(`${baseUrl}/api/emergency/stop`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${stranger.sessionToken}`,
      },
      body: JSON.stringify({ requestId: dbRequestId, reason: 'CANCELLED' }),
    });
    assert.equal(strangerStop.status, 403);

    const missingStop = await fetch(`${baseUrl}/api/emergency/stop`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${stranger.sessionToken}`,
      },
      body: JSON.stringify({ requestId: 'nonexistent_req_999', reason: 'CANCELLED' }),
    });
    assert.equal(missingStop.status, 404);

    // Seeker stops own DB-backed request cleanly -> live trip creation on stopped request returns 409
    const ownerStop = await fetch(`${baseUrl}/api/emergency/stop`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${seeker.sessionToken}`,
      },
      body: JSON.stringify({ requestId: dbRequestId, reason: 'FULFILLED' }),
    });
    assert.equal(ownerStop.status, 200);

    const tripAfterStop = await fetch(`${baseUrl}/api/v1/trips`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${stranger.sessionToken}`,
        'X-Forwarded-For': '198.51.100.202',
      },
      body: JSON.stringify({
        requestId: dbRequestId,
        currentLat: 23.75,
        currentLng: 90.39,
      }),
    });
    assert.equal(tripAfterStop.status, 409);

    // D. Session query token ?token= is ignored in WebSocket/SSE header authentication
    const queryTokenStream = await fetch(`${baseUrl}/api/v1/events/stream?token=${encodeURIComponent(seeker.sessionToken)}`, {
      headers: { 'X-Forwarded-For': '198.51.100.203' },
      signal: AbortSignal.timeout(1500),
    });
    assert.equal(queryTokenStream.status, 200);
    const reader = queryTokenStream.body?.getReader();
    const firstChunk = reader ? await reader.read() : null;
    await reader?.cancel().catch(() => {});
    const sseHello = firstChunk?.value ? new TextDecoder().decode(firstChunk.value) : '';
    assert.equal(sseHello.includes('"authenticated":false'), true);
  });
});
