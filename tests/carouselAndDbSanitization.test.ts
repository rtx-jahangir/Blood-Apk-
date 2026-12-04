import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { ensureMainPostgresReady } from '../src/db/index.ts';
import { sanitizeDatabaseLogMessage, validateAndNormalizeNeonUrl } from '../src/db/neonConfig.ts';
import {
  clampSlideIndex,
  getLocalizedSlideCopy,
  getNextSlideIndex,
  getPrevSlideIndex,
} from '../src/utils/carouselSlides.ts';

describe('Database Log Sanitization, Example Host Guard & Isolated Env Handling', () => {
  it('preserves real SQL/network error diagnostics while scrubbing embedded credentials', () => {
    const rawMsg =
      'connect ENOTFOUND postgresql://bloodsearch:SuperSecret123@ep-demo.aws.neon.tech/neondb?sslmode=verify-full timed out';
    const sanitized = sanitizeDatabaseLogMessage(rawMsg);
    assert.ok(sanitized.includes('ENOTFOUND'), 'Must preserve underlying network diagnostic');
    assert.ok(sanitized.includes('timed out'), 'Must preserve trailing error text');
    assert.ok(!sanitized.includes('SuperSecret123'), 'Must scrub database password');
    assert.ok(!sanitized.includes('bloodsearch'), 'Must scrub full database username');
    assert.ok(sanitized.includes('********@'), 'Must redact URI credentials cleanly');

    const plainTextErr = sanitizeDatabaseLogMessage('getaddrinfo ENOTFOUND db.internal');
    assert.equal(plainTextErr, 'getaddrinfo ENOTFOUND db.internal');
  });

  it('marks ep-example placeholder Neon hosts as unconfigured so verification skips fake endpoints cleanly', () => {
    const info = validateAndNormalizeNeonUrl(
      'postgresql://bloodsearch:SecretPass!@ep-example-pooler.ap-southeast-1.aws.neon.tech/neondb?sslmode=verify-full',
      { env: { NODE_ENV: 'production' } }
    );
    assert.equal(info.configured, false);
    assert.equal(info.connectionString, '');
    assert.ok(!info.redactedUrl.includes('SecretPass!'));
    assert.ok(info.warnings.some((w) => w.includes('placeholder')));
  });

  it('never leaks process singletonInfo when ensureMainPostgresReady is invoked with isolated env', async () => {
    const result = await ensureMainPostgresReady({
      NODE_ENV: 'test',
      DATABASE_URL:
        'postgresql://bloodsearch:Secret99@ep-example-pooler.ap-southeast-1.aws.neon.tech/neondb?sslmode=verify-full',
    });
    assert.equal(result.db, null);
    assert.equal(result.pool, null);
    assert.equal(result.info.configured, false);
    assert.ok(!result.info.redactedUrl.includes('SERVER_ISOLATED_PG16'));
  });
});

describe('Hero Visual Carousel Pure Navigation Helpers', () => {
  it('wraps next, previous, and clamped slide indices cleanly', () => {
    assert.equal(getNextSlideIndex(0, 3), 1);
    assert.equal(getNextSlideIndex(2, 3), 0);
    assert.equal(getPrevSlideIndex(0, 3), 2);
    assert.equal(getPrevSlideIndex(2, 3), 1);
    assert.equal(clampSlideIndex(-1, 3), 2);
    assert.equal(clampSlideIndex(4, 3), 1);
    assert.equal(getNextSlideIndex(0, 0), 0);
  });

  it('selects Bengali vs English copy accurately', () => {
    const sample = {
      id: 's1',
      imageSrc: '/img.jpg',
      titleBn: 'বাংলা শিরোনাম',
      titleEn: 'English Title',
      captionBn: 'বাংলা বিবরণ',
      captionEn: 'English Caption',
      altBn: 'বাংলা অল্ট',
      altEn: 'English Alt',
      ctaLabelBn: 'খুঁজুন',
      ctaLabelEn: 'Browse',
      actionType: 'SEARCH' as const,
    };
    const bn = getLocalizedSlideCopy(sample, 'bn');
    assert.equal(bn.title, 'বাংলা শিরোনাম');
    assert.equal(bn.ctaLabel, 'খুঁজুন');
    const en = getLocalizedSlideCopy(sample, 'en');
    assert.equal(en.title, 'English Title');
    assert.equal(en.ctaLabel, 'Browse');
  });
});
