import assert from 'node:assert/strict';
import test from 'node:test';
import { getQikinkCredentials, getQikinkStatusSummary, testQikinkConnection } from './qikink';

const credentials = {
  QIKINK_CLIENT_ID: 'sandbox-id',
  QIKINK_CLIENT_SECRET: 'sandbox-secret',
  QIKINK_LIVE_CLIENT_ID: 'live-id',
  QIKINK_LIVE_CLIENT_SECRET: 'live-secret',
};

test('live and sandbox credentials stay separate', () => {
  assert.deepEqual(getQikinkCredentials('sandbox', credentials), {
    clientId: 'sandbox-id', clientSecret: 'sandbox-secret', configured: true, env: 'sandbox',
  });
  assert.deepEqual(getQikinkCredentials('live', credentials), {
    clientId: 'live-id', clientSecret: 'live-secret', configured: true, env: 'live',
  });
  assert.equal(getQikinkCredentials('live', {
    QIKINK_CLIENT_ID: 'sandbox-id', QIKINK_CLIENT_SECRET: 'sandbox-secret',
  }).configured, false);
});

test('live authentication check fails closed without separate live secrets', async () => {
  const result = await testQikinkConnection('live', {
    QIKINK_CLIENT_ID: 'sandbox-id', QIKINK_CLIENT_SECRET: 'sandbox-secret',
  });
  assert.equal(result.ok, false);
  assert.equal(result.env, 'live');
  assert.equal(getQikinkStatusSummary(false, 'sandbox', credentials).env, 'sandbox');
});
