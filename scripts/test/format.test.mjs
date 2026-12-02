import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatWhen } from '../../apps/web/lib/format.ts';

test('Activity timestamps follow the local timezone and have a stable UTC fallback', () => {
  const previousTz = process.env.TZ;
  const iso = '2026-12-03T01:40:00.000Z';
  try {
    process.env.TZ = 'America/Los_Angeles';
    assert.equal(formatWhen(iso), 'Dec 2, 2026, 5:40 PM');
    assert.equal(formatWhen(iso, 'UTC'), 'Dec 3, 2026, 1:40 AM');

    process.env.TZ = 'Asia/Tokyo';
    assert.equal(formatWhen(iso), 'Dec 3, 2026, 10:40 AM');
    assert.equal(formatWhen(iso, 'UTC'), 'Dec 3, 2026, 1:40 AM');
  } finally {
    if (previousTz === undefined) delete process.env.TZ;
    else process.env.TZ = previousTz;
  }
});
