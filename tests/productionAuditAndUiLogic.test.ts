import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { eq } from 'drizzle-orm';
import { drizzle as drizzlePglite } from 'drizzle-orm/pglite';
import { createEmergencyApiApp } from '../server';
import { setDatabaseOverrideForTesting, type BloodSearchDatabase } from '../src/db/index';
import type { AuthenticatedActor } from '../src/db/repositories/bloodSearchRepo';
import { resetPostgisCacheForTesting } from '../src/db/neonMonitor';
import * as fullSchema from '../src/db/schema';
import { bloodRequests, donorProfiles, reports } from '../src/db/schema';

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

// Valid 1x1 PNG raster image encoded in base64 (passes magic-byte raster guard)
const VALID_1X1_PNG_DATA_URL =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

const TEST_ACTORS: Record<string, AuthenticatedActor> = {
  'token-admin': {
    uid: 'uid_audit_admin_01',
    email: 'shamimrakib015@gmail.com',
    emailVerified: true,
    ipHash: 'ip_audit_admin',
  },
  'token-donor-a': {
    uid: 'uid_donor_alpha_01',
    email: 'shared.volunteer@example.com',
    emailVerified: true,
    ipHash: 'ip_alpha',
  },
  'token-donor-b': {
    uid: 'uid_donor_beta_02',
    email: 'shared.volunteer@example.com',
    emailVerified: true,
    ipHash: 'ip_beta',
  },
  'token-reporter': {
    uid: 'uid_reporter_gamma_03',
    email: 'reporter.gamma@example.com',
    emailVerified: true,
    ipHash: 'ip_gamma',
  },
};

describe('Production Audit, HTTP 500 Fix, Reporting Moderation & UI Structure Suite', () => {
  let pgClient: PGlite;
  let db: BloodSearchDatabase;
  let server: http.Server;
  let baseUrl = '';

  before(async () => {
    resetPostgisCacheForTesting();
    pgClient = new PGlite();
    const ddlSql = findCoreMigrationSql();
    await pgClient.exec(ddlSql.replace(/--> statement-breakpoint/g, '\n'));

    db = drizzlePglite(pgClient, { schema: fullSchema }) as unknown as BloodSearchDatabase;
    setDatabaseOverrideForTesting(db);

    const app = createEmergencyApiApp({
      verifyNeonActorOverride: async (token: string) => TEST_ACTORS[token] || null,
    });

    server = http.createServer(app);
    await new Promise<void>((resolve) => {
      server.listen(0, '127.0.0.1', () => resolve());
    });
    const addr = server.address() as { port: number };
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  after(async () => {
    setDatabaseOverrideForTesting(null);
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await pgClient.close();
  });

  async function apiJson(
    method: string,
    route: string,
    opts?: { token?: string; body?: unknown }
  ): Promise<{ status: number; headers: Headers; json: any }> {
    const headers: Record<string, string> = {};
    if (opts?.token) headers.Authorization = `Bearer ${opts.token}`;
    if (opts?.body !== undefined) headers['Content-Type'] = 'application/json';

    const resp = await fetch(`${baseUrl}${route}`, {
      method,
      headers,
      body: opts?.body !== undefined ? JSON.stringify(opts.body) : undefined,
    });
    const json = await resp.json().catch(() => ({}));
    return { status: resp.status, headers: resp.headers, json };
  }

  it('1. Prevents HTTP 500 on duplicate email / raster avatar upload in POST /api/v1/donors/profile', async () => {
    const firstProfile = await apiJson('POST', '/api/v1/donors/profile', {
      token: 'token-donor-a',
      body: {
        displayName: 'Rakibul Hasan',
        bloodGroup: 'A+',
        age: 25,
        weightKg: 70,
        gender: 'Male',
        district: 'Dhaka',
        area: 'Dhanmondi',
        phone: '+8801872622123',
        whatsappNumber: '+8801872622123',
        facebookProfileUrl: 'https://www.facebook.com/profile.php?id=61596768470267',
        avatarUrl: VALID_1X1_PNG_DATA_URL,
        medicalDeclarationAccepted: true,
      },
    });
    assert.equal(firstProfile.status, 201);
    assert.equal(firstProfile.json.ok, true);
    assert.equal(firstProfile.json.profile.bloodGroup, 'A+');

    // Second user signing up with the exact same normalized email must NOT fail with 500 (uq_users_email_lower)
    const secondProfile = await apiJson('POST', '/api/v1/donors/profile', {
      token: 'token-donor-b',
      body: {
        displayName: 'Tariqul Islam',
        bloodGroup: 'O+',
        age: 28,
        weightKg: 68,
        gender: 'Male',
        district: 'Dhaka',
        area: 'Mirpur',
        phone: '+8801711223344',
        avatarUrl: VALID_1X1_PNG_DATA_URL,
        medicalDeclarationAccepted: true,
      },
    });
    assert.equal(secondProfile.status, 201);
    assert.equal(secondProfile.json.ok, true);
    assert.equal(secondProfile.json.profile.bloodGroup, 'O+');

    // Non-raster SVG avatar must be rejected with 400 (never 500)
    const svgReject = await apiJson('POST', '/api/v1/donors/profile', {
      token: 'token-donor-a',
      body: {
        displayName: 'Rakibul Hasan',
        bloodGroup: 'A+',
        district: 'Dhaka',
        area: 'Dhanmondi',
        phone: '+8801872622123',
        avatarUrl: 'data:image/svg+xml;base64,PHN2ZyBvbmxvYWQ9YWxlcnQoMSk+PC9zdmc+',
      },
    });
    assert.equal(svgReject.status, 400);
    assert.equal(svgReject.json.ok, false);
  });

  it('2. Supports allowlisted FAKE_DONOR & FAKE_REQUEST reports, ignores unknown UID/UUID safely, and moderates targets via Admin', async () => {
    // Unknown accusedUid & malformed relatedRequestId must not trigger FK/UUID HTTP 500
    const badRefReport = await apiJson('POST', '/api/v1/reports', {
      token: 'token-reporter',
      body: {
        targetType: 'DONOR',
        accusedUid: 'uid_does_not_exist_999',
        relatedRequestId: 'not-a-valid-uuid',
        accusedName: 'Ghost Donor',
        category: 'CUSTOM_UNLISTED_HACK',
        description: 'Suspicious donor profile demanding mobile financial transfer.',
      },
    });
    assert.equal(badRefReport.status, 201);
    assert.equal(badRefReport.json.report.category, 'OTHER');
    assert.equal(badRefReport.json.report.accusedUid, null);
    assert.equal(badRefReport.json.report.relatedRequestId, null);

    // Report existing fake donor & block via Admin moderation
    const fakeDonorReport = await apiJson('POST', '/api/v1/reports', {
      token: 'token-reporter',
      body: {
        targetType: 'DONOR',
        accusedUid: 'uid_donor_beta_02',
        accusedName: 'Tariqul Islam',
        category: 'FAKE_DONOR',
        description: 'Phone is unreachable and donor admits fake profile details.',
      },
    });
    assert.equal(fakeDonorReport.status, 201);
    assert.equal(fakeDonorReport.json.report.category, 'FAKE_DONOR');
    assert.equal(fakeDonorReport.json.report.targetType, 'DONOR');

    // Create a fake blood request then report and moderate it
    const reqRes = await apiJson('POST', '/api/v1/requests', {
      token: 'token-donor-b',
      body: {
        patientName: 'Test Suspicious Patient',
        bloodGroup: 'B+',
        bagsNeeded: 1,
        urgency: 'URGENT',
        hospitalName: 'Dhaka Medical College Hospital',
        district: 'Dhaka',
        area: 'Shahbag',
        contactName: 'Tariqul',
        contactPhone: '+8801711223344',
      },
    });
    assert.equal(reqRes.status, 201);
    const createdReqId = reqRes.json.request.id;

    const fakeRequestReport = await apiJson('POST', '/api/v1/reports', {
      token: 'token-reporter',
      body: {
        targetType: 'REQUEST',
        relatedRequestId: createdReqId,
        accusedUid: 'uid_donor_beta_02',
        accusedName: 'Test Suspicious Patient',
        category: 'FAKE_REQUEST',
        description: 'Hospital desk confirmed no patient with this name is admitted.',
      },
    });
    assert.equal(fakeRequestReport.status, 201);
    assert.equal(fakeRequestReport.json.report.targetType, 'REQUEST');
    assert.equal(fakeRequestReport.json.report.relatedRequestId, createdReqId);

    // Non-admin cannot view admin reports
    const deniedList = await apiJson('GET', '/api/v1/admin/reports', { token: 'token-reporter' });
    assert.equal(deniedList.status, 403);

    // Admin lists and moderates both fake donor and fake request
    const adminList = await apiJson('GET', '/api/v1/admin/reports', { token: 'token-admin' });
    assert.equal(adminList.status, 200);
    assert.ok(adminList.json.items.length >= 3);

    const resolveDonor = await apiJson(
      'POST',
      `/api/v1/admin/reports/${fakeDonorReport.json.report.id}/resolve`,
      {
        token: 'token-admin',
        body: { status: 'ACTION_TAKEN', moderateTarget: true, resolutionNote: 'Donor hidden as fake.' },
      }
    );
    assert.equal(resolveDonor.status, 200);
    assert.equal(resolveDonor.json.report.status, 'ACTION_TAKEN');

    const [moderatedDonor] = await db
      .select()
      .from(donorProfiles)
      .where(eq(donorProfiles.userUid, 'uid_donor_beta_02'))
      .limit(1);
    assert.equal(moderatedDonor?.isAvailable, false);
    assert.equal(moderatedDonor?.availabilityStatus, 'OFFLINE');

    const resolveReq = await apiJson(
      'POST',
      `/api/v1/admin/reports/${fakeRequestReport.json.report.id}/resolve`,
      {
        token: 'token-admin',
        body: { status: 'ACTION_TAKEN', moderateTarget: true, resolutionNote: 'Fake request cancelled.' },
      }
    );
    assert.equal(resolveReq.status, 200);

    const [moderatedReq] = await db
      .select()
      .from(bloodRequests)
      .where(eq(bloodRequests.id, createdReqId))
      .limit(1);
    assert.equal(moderatedReq?.status, 'CANCELLED');
    assert.equal(moderatedReq?.resolutionReason, 'MODERATED_REPORT_ACTION_TAKEN');
  });

  it('3. Emits valid Permissions-Policy without deprecated bluetooth=() token on Express, vite.config.ts, and vercel.json', async () => {
    const res = await apiJson('GET', '/api/v1/health');
    const policy = res.headers.get('permissions-policy') || '';
    assert.ok(!policy.includes('bluetooth='), 'Express Permissions-Policy must not emit bluetooth=()');

    const viteConfig = fs.readFileSync(path.join(ROOT_DIR, 'vite.config.ts'), 'utf8');
    assert.ok(!viteConfig.includes('bluetooth='), 'vite.config.ts Permissions-Policy must not emit bluetooth=()');

    const vercelConfig = fs.readFileSync(path.join(ROOT_DIR, 'vercel.json'), 'utf8');
    assert.ok(!vercelConfig.includes('bluetooth='), 'vercel.json Permissions-Policy must not emit bluetooth=()');
  });

  it('4. Verifies Home redesign, Privacy Policy disclaimer, SEO meta, Web-safe token policy & Mobile map nav', () => {
    const homeSource = fs.readFileSync(path.join(ROOT_DIR, 'src/components/donor/DonorHomeView.tsx'), 'utf8');
    assert.ok(!homeSource.includes("from 'leaflet'"), 'DonorHomeView must not embed Leaflet mini-map');
    assert.ok(!homeSource.includes('mapContainerRef'), 'DonorHomeView mini-map container must be removed');
    for (const bg of ['ALL', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']) {
      assert.ok(homeSource.includes(`'${bg}'`), `Home blood group strip missing ${bg}`);
    }

    const mobileNavSource = fs.readFileSync(path.join(ROOT_DIR, 'src/components/MobileBottomNav.tsx'), 'utf8');
    assert.ok(mobileNavSource.includes("setActiveTab('map')"), 'MobileBottomNav slot 4 must open Live Map');

    const serviceSource = fs.readFileSync(path.join(ROOT_DIR, 'src/services/bloodSearchService.ts'), 'utf8');
    assert.ok(
      serviceSource.includes('isNativeCapacitorApp()'),
      'bloodSearchService must scope sessionStorage tokens strictly to native Capacitor'
    );

    const privacySource = fs.readFileSync(
      path.join(ROOT_DIR, 'src/components/ecosystem/PrivacyPolicyModal.tsx'),
      'utf8'
    );
    assert.ok(privacySource.includes('999'), 'Privacy/Terms modal must display emergency 999 helpline');
    assert.ok(privacySource.includes('16263'), 'Privacy/Terms modal must display 16263 Shastho Batayon');
    assert.ok(!privacySource.includes('সেল-রেডি'), 'Privacy/Terms modal must not contain Play Store sales copy');

    const htmlSource = fs.readFileSync(path.join(ROOT_DIR, 'index.html'), 'utf8');
    assert.ok(htmlSource.includes('property="og:title"'), 'index.html must define og:title');
    assert.ok(htmlSource.includes('name="twitter:card"'), 'index.html must define twitter:card');
    assert.ok(htmlSource.includes('application/ld+json'), 'index.html must include Schema.org JSON-LD');
    assert.ok(htmlSource.includes('"WebApplication"'), 'index.html JSON-LD must declare WebApplication schema');

    const floatingChatSource = fs.readFileSync(
      path.join(ROOT_DIR, 'src/components/donor/FloatingChatWidget.tsx'),
      'utf8'
    );
    assert.ok(
      !floatingChatSource.includes('sm:w-[460px]'),
      'FloatingChatWidget must not render a cramped half-screen drawer'
    );

    const smartCardSource = fs.readFileSync(
      path.join(ROOT_DIR, 'src/components/donor/SmartDonorIdCard.tsx'),
      'utf8'
    );
    assert.ok(smartCardSource.includes('bsGoldChipGrad'), 'SmartDonorIdCard must include gold EMV chip SVG');
    assert.ok(smartCardSource.includes('effectiveAvatar'), 'SmartDonorIdCard must render donor portrait photo');
    const profileSource = fs.readFileSync(
      path.join(ROOT_DIR, 'src/components/donor/DonorProfileView.tsx'),
      'utf8'
    );
    assert.ok(profileSource.includes('<SmartDonorIdCard'), 'DonorProfileView must render SmartDonorIdCard');
    assert.ok(profileSource.includes('avatarUrl: displayAvatar'), 'PNG export must receive user avatarUrl');
    assert.ok(
      profileSource.indexOf('<SmartDonorIdCard') < profileSource.indexOf('Profile Card Header'),
      'SmartDonorIdCard must render above the fold at the top of DonorProfileView'
    );

    const headerSource = fs.readFileSync(
      path.join(ROOT_DIR, 'src/components/mobile/MobileAppHeader.tsx'),
      'utf8'
    );
    assert.ok(!headerSource.includes('স্মার্ট কার্ড'), 'Header must not add a separate Smart Card tab');
    assert.ok(!homeSource.includes('স্মার্ট আইডি কার্ড'), 'Home view must not add a separate Smart Card CTA');
  });

  it('5. Validates 10 seeded community donors, Facebook links, idempotency, and opted-in contact retrieval', async () => {
    const { COMMUNITY_DONOR_SEEDS, ensureCommunityDonorsSeeded } = await import(
      '../src/db/seedCommunityDonors'
    );
    const { auditLogs: auditTable } = await import('../src/db/schema');

    assert.equal(COMMUNITY_DONOR_SEEDS.length, 10, 'Expected exactly 10 seeded community donors');
    for (const seed of COMMUNITY_DONOR_SEEDS) {
      assert.ok(seed.uid.startsWith('usr_comm_'), `Seed UID ${seed.uid} must use usr_comm_ prefix`);
      assert.match(seed.phoneE164, /^\+8801\d{9}$/, `Seed phone ${seed.phoneE164} must be valid BD E164`);
      assert.ok(
        seed.facebookProfileUrl.startsWith('https://www.facebook.com/'),
        `Seed Facebook URL for ${seed.displayName} must be valid`
      );
    }

    // Skips cleanly when donors are already present from earlier tests
    const skipExisting = await ensureCommunityDonorsSeeded(db);
    assert.equal(skipExisting.seededCount, 0);
    assert.equal(skipExisting.skippedReason, 'DONORS_ALREADY_PRESENT');

    // Force-seeds all 10 community donors and verifies opted-in contact endpoint returns Facebook & phone
    const seeded = await ensureCommunityDonorsSeeded(db, { force: true });
    assert.equal(seeded.seededCount, 10);

    const searchRes = await apiJson('GET', '/api/v1/donors/search?limit=50');
    assert.equal(searchRes.status, 200);
    const returnedUids = new Set((searchRes.json.items || []).map((item: any) => item.userUid));
    assert.ok(returnedUids.has('usr_comm_shivlu_01'));
    assert.ok(returnedUids.has('usr_comm_sahaf_06'));
    assert.ok(returnedUids.has('usr_comm_riad_10'));

    const optInRes = await apiJson('GET', '/api/v1/donors/usr_comm_sahaf_06/opted-in-contact');
    assert.equal(optInRes.status, 200);
    assert.equal(optInRes.json.contact?.phoneE164, '+8801712645890');
    assert.equal(optInRes.json.contact?.facebookProfileUrl, 'https://www.facebook.com/NobelSahaf');

    // Clear donorProfiles temporarily to verify OWNER_DATABASE_WIPE_ZERO_SLATE guard
    await db.delete(donorProfiles);
    await db.insert(auditTable).values({
      action: 'OWNER_DATABASE_WIPE_ZERO_SLATE',
      targetEntityType: 'SYSTEM',
      targetEntityId: 'wipe-test',
    });
    const skippedWipe = await ensureCommunityDonorsSeeded(db);
    assert.equal(skippedWipe.seededCount, 0);
    assert.equal(skippedWipe.skippedReason, 'RESPECTING_OWNER_WIPE');
  });

  it('6. Enforces calm obsidian Dark Mode palette without green eco backgrounds or white halo rings', () => {
    const cssSource = fs.readFileSync(path.join(ROOT_DIR, 'src/index.css'), 'utf8');
    assert.ok(!cssSource.includes('#0b120f'), 'Dark eco green background #0b120f must be removed');
    assert.ok(!cssSource.includes('#111a16'), 'Dark eco green card #111a16 must be removed');
    assert.ok(cssSource.includes('#0b0f17'), 'Calm obsidian Dark Mode canvas #0b0f17 must be present');
    assert.ok(cssSource.includes('.btn-soft-blue'), '.btn-soft-blue utility class must be defined');

    const donorSearchSource = fs.readFileSync(
      path.join(ROOT_DIR, 'src/components/DonorSearch.tsx'),
      'utf8'
    );
    assert.ok(
      !donorSearchSource.includes('dark:ring-white/70'),
      'DonorSearch must not render glaring dark:ring-white/70 rings'
    );

    const headerSource = fs.readFileSync(
      path.join(ROOT_DIR, 'src/components/mobile/MobileAppHeader.tsx'),
      'utf8'
    );
    assert.ok(!headerSource.includes('#090f0c'), 'Header must not use dark-green #090f0c');
  });
});

