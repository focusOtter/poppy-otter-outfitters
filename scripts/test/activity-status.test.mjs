import assert from 'node:assert/strict';
import { test } from 'node:test';
import { activityStatusTone } from '../../apps/web/lib/activity-status.ts';

test('Activity marks 2xx responses as successful', () => {
  for (const status of [200, 201, 204, 299]) {
    assert.equal(activityStatusTone(status, 'ok'), 'success', `HTTP ${status}`);
  }
});

test('Activity keeps the expected consent challenge and non-failure statuses neutral', () => {
  assert.equal(activityStatusTone(401, 'sign_in_required'), 'neutral');
  for (const status of [199, 300, 304, 399, 600]) {
    assert.equal(activityStatusTone(status, 'ok'), 'neutral', `HTTP ${status}`);
  }
});

test('Activity marks client and server failures as errors', () => {
  assert.equal(activityStatusTone(401, 'invalid_token'), 'error');
  for (const status of [400, 403, 404, 499, 500, 503, 599]) {
    assert.equal(activityStatusTone(status, `http_${status}`), 'error', `HTTP ${status}`);
  }
});

test('Only a 401 sign-in challenge is neutral, not a refused permission or mislabeled failure', () => {
  assert.equal(activityStatusTone(403, 'sign_in_required'), 'error');
  assert.equal(activityStatusTone(500, 'sign_in_required'), 'error');
  assert.equal(activityStatusTone(401, 'policy_denied'), 'error');
});
