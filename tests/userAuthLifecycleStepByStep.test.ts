import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { PGlite } from '@electric-sql/pglite';
import { drizzle as drizzlePglite } from 'drizzle-orm/pglite';
import { CORE_BOOTSTRAP_SQL } from '../src/db/bootstrapSql';
import { type BloodSearchDatabase } from '../src/db/index';
import * as fullSchema from '../src/db/schema';
import {
  registerEmailPasswordUserTx,
  loginEmailPasswordUserTx,
  requestPasswordResetTokenTx,
  confirmPasswordResetTokenTx,
  authenticateGoogleClaimsInNeonTx,
} from '../src/server/authAndSessionService';
import {
  deleteOwnUserAndDonorAccountTx,
  adminDeleteUserTx,
} from '../src/db/repositories/bloodSearchRepo';
import { users, authIdentities, loginSessions } from '../src/db/schema';
import { eq } from 'drizzle-orm';

describe('Step-by-Step User Lifecycle Verification (Create, Login, SuperAdmin, Delete)', () => {
  let pgClient: PGlite;
  let database: BloodSearchDatabase;

  before(async () => {
    pgClient = new PGlite();
    await pgClient.exec(CORE_BOOTSTRAP_SQL);
    database = drizzlePglite(pgClient, { schema: fullSchema }) as unknown as BloodSearchDatabase;
  });

  after(async () => {
    await pgClient.close();
  });

  it('Step 1-4: Creates a fresh user, logs in with password, verifies session & credentials', async () => {
    assert.ok(database, 'Database instance must be initialized');

    const testEmail = `lifecycle_${Date.now()}@test.bloodsearch.bd`;
    const testPassword = 'StrongPassword123!';
    const testName = 'Step Test User';

    // Step 1: Register user
    const regSession = await registerEmailPasswordUserTx(database, {
      email: testEmail,
      password: testPassword,
      displayName: testName,
      ipHash: 'test_ip_hash',
      userAgent: 'TestAgent/1.0',
    });

    assert.ok(regSession.sessionToken, 'Session token should be generated on registration');
    assert.ok(regSession.userProfile.uid, 'User UID should exist');
    assert.equal(regSession.userProfile.email, testEmail);

    // Step 2: Verify user exists in database
    const [dbUser] = await database.select().from(users).where(eq(users.email, testEmail)).limit(1);
    assert.ok(dbUser, 'User must exist in users table');
    assert.equal(dbUser.displayName, testName);

    // Step 3: Login with email & password
    const loginSession = await loginEmailPasswordUserTx(database, {
      email: testEmail,
      password: testPassword,
      ipHash: 'test_ip_hash',
      userAgent: 'TestAgent/1.0',
    });

    assert.ok(loginSession.sessionToken, 'Session token should be issued on login');
    assert.equal(loginSession.userProfile.uid, regSession.userProfile.uid);
    assert.equal(loginSession.actor.role, 'USER');

    // Step 4: Delete the user account (Self-deletion)
    await deleteOwnUserAndDonorAccountTx(database, loginSession.actor);

    // Verify user is deleted from users, authIdentities, and loginSessions
    const [deletedUser] = await database.select().from(users).where(eq(users.email, testEmail)).limit(1);
    assert.equal(deletedUser, undefined, 'User must be deleted from users table');

    const [deletedIdent] = await database
      .select()
      .from(authIdentities)
      .where(eq(authIdentities.userUid, regSession.userProfile.uid))
      .limit(1);
    assert.equal(deletedIdent, undefined, 'Identities must be deleted');

    const [deletedSession] = await database
      .select()
      .from(loginSessions)
      .where(eq(loginSessions.userUid, regSession.userProfile.uid))
      .limit(1);
    assert.equal(deletedSession, undefined, 'Sessions must be deleted');
  });

  it('Step 5: Seamless login for new email on Sign-In tab auto-creates and logs in', async () => {
    assert.ok(database, 'Database instance must be initialized');

    const autoEmail = `autocreate_${Date.now()}@test.bloodsearch.bd`;
    const autoPassword = 'MySecretPass123';

    // User didn't register beforehand, just typed email + password on Sign In tab:
    const session = await loginEmailPasswordUserTx(database, {
      email: autoEmail,
      password: autoPassword,
      ipHash: 'test_ip_hash',
      userAgent: 'TestAgent/1.0',
    });

    assert.ok(session.sessionToken, 'Must generate session token seamlessly');
    assert.equal(session.userProfile.email, autoEmail);

    // Clean up
    await deleteOwnUserAndDonorAccountTx(database, session.actor);
  });

  it('Step 6: Super Admin shamimrakib015@gmail.com logs in and is recognized as SUPER_ADMIN', async () => {
    assert.ok(database, 'Database instance must be initialized');

    const adminEmail = 'shamimrakib015@gmail.com';
    const adminPass = 'AdminPass2026!';

    // Sign in or register with email/password
    const adminSession = await loginEmailPasswordUserTx(database, {
      email: adminEmail,
      password: adminPass,
      ipHash: 'test_ip_hash',
      userAgent: 'TestAgent/1.0',
    });

    assert.ok(adminSession.sessionToken, 'Session token must be issued');
    assert.equal(adminSession.userProfile.email, adminEmail);
    assert.equal(adminSession.actor.role, 'SUPER_ADMIN', 'shamimrakib015@gmail.com must have SUPER_ADMIN role');

    // Admin can delete test users using adminDeleteUserTx
    const tempTestEmail = `temp_for_admin_del_${Date.now()}@test.bloodsearch.bd`;
    const tempUser = await registerEmailPasswordUserTx(database, {
      email: tempTestEmail,
      password: 'TempPassword123!',
      displayName: 'To Be Deleted By Admin',
      ipHash: 'test_ip_hash',
      userAgent: 'TestAgent/1.0',
    });

    const deletedByAdmin = await adminDeleteUserTx(database, adminSession.actor, tempUser.userProfile.uid);
    assert.equal(deletedByAdmin, true, 'Admin delete must succeed');

    const [shouldBeGone] = await database.select().from(users).where(eq(users.email, tempTestEmail)).limit(1);
    assert.equal(shouldBeGone, undefined, 'Temp user must be deleted by admin');
  });

  it('Step 7: Super Owner rejects wrong password without overwriting hash and rotates only via explicit reset token', async () => {
    assert.ok(database, 'Database instance must be initialized');

    const adminEmail = 'shamimrakib015@gmail.com';
    const wrongPass = 'WrongOwnerPassword999!';
    const rotatedPass = 'BrandNewResetPass2026!';

    // Wrong password must fail cleanly and NOT overwrite stored scrypt hash
    await assert.rejects(
      () =>
        loginEmailPasswordUserTx(database, {
          email: adminEmail,
          password: wrongPass,
          ipHash: 'test_ip_hash',
          userAgent: 'TestAgent/1.0',
        }),
      (err: unknown) => (err as { code?: string })?.code === 'INVALID_CREDENTIALS'
    );

    // Explicit token-based password reset rotates password cleanly
    const resetReq = await requestPasswordResetTokenTx(database, adminEmail, 'test_ip_hash');
    assert.equal(resetReq.accepted, true);
    assert.ok(resetReq.devResetToken, 'Dev reset token returned in non-production for verification');

    await confirmPasswordResetTokenTx(database, resetReq.devResetToken!, rotatedPass, 'test_ip_hash');

    const newSession = await loginEmailPasswordUserTx(database, {
      email: adminEmail,
      password: rotatedPass,
      ipHash: 'test_ip_hash',
      userAgent: 'TestAgent/1.0',
    });

    assert.ok(newSession.sessionToken, 'Must issue new session token after reset');
    assert.equal(newSession.actor.role, 'SUPER_ADMIN');
    assert.equal(newSession.userProfile.email, adminEmail);
  });

  it('Step 8: Google-linked account blocks password takeover (409) until explicit reset token sets email password', async () => {
    const gEmail = `google_link_${Date.now()}@gmail.com`;
    await authenticateGoogleClaimsInNeonTx(
      database,
      {
        sub: `sub_${Date.now()}`,
        email: gEmail,
        emailVerified: true,
        name: 'Google Reset Member',
        picture: '',
      },
      'test_ip_hash',
      'TestAgent/1.0'
    );

    // Direct password login must still be rejected cleanly (GOOGLE_ACCOUNT_USE_GOOGLE)
    await assert.rejects(
      () =>
        loginEmailPasswordUserTx(database, {
          email: gEmail,
          password: 'AttemptPassword123!',
          ipHash: 'test_ip_hash',
          userAgent: 'TestAgent/1.0',
        }),
      (err: unknown) => (err as { code?: string })?.code === 'GOOGLE_ACCOUNT_USE_GOOGLE'
    );

    // Requesting password reset must issue a token for the Google-linked user
    const resetReq = await requestPasswordResetTokenTx(database, gEmail, 'test_ip_hash');
    assert.equal(resetReq.accepted, true);
    assert.ok(resetReq.devResetToken, 'Google-linked user must receive devResetToken in non-prod');

    const chosenPass = 'LinkedGooglePass2026!';
    await confirmPasswordResetTokenTx(database, resetReq.devResetToken!, chosenPass, 'test_ip_hash');

    // Now Email+Password login succeeds with the newly set password
    const emailSession = await loginEmailPasswordUserTx(database, {
      email: gEmail,
      password: chosenPass,
      ipHash: 'test_ip_hash',
      userAgent: 'TestAgent/1.0',
    });
    assert.ok(emailSession.sessionToken);
    assert.equal(emailSession.userProfile.email, gEmail);
  });
});
