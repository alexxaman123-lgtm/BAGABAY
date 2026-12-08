import assert from 'node:assert/strict';
import test from 'node:test';
import { getQikinkCredentials, getQikinkStatusSummary, testQikinkConnection } from './qikink';

const credentials = { QIKINK_LIVE_CLIENT_ID: 'live-id', QIKINK_LIVE_CLIENT_SECRET: 'live-secret' };

test('live credentials are read only from the live secrets', () => {
  assert.deepEqual(getQikinkCredentials('live', credentials), {
    clientId: 'live-id', clientSecret: 'live-secret', configured: true, env: 'live',
  });
  assert.equal(getQikinkCredentials('live', {}).configured, false);
  assert.equal(getQikinkStatusSummary(false, 'live', credentials).env, 'live');
});

test('live authentication check fails closed without live secrets', async () => {
  const result = await testQikinkConnection('live', {});
  assert.equal(result.ok, false);
  assert.equal(result.env, 'live');
});
