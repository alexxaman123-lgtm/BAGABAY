import type { Order, QikinkStatusSummary } from '../src/types/commerce';
import { buildQikinkOrderPayload } from '../src/utils/commerceRules';
import { sanitizeText } from '../src/utils/sanitize';

const FULFILLMENT_FETCH_TIMEOUT_MS = 10_000;

const LIVE_FULFILLMENT_BASE = 'https://api.qikink.com';

interface QikinkSecrets {
  QIKINK_LIVE_CLIENT_ID?: string;
  QIKINK_LIVE_CLIENT_SECRET?: string;
}

let cachedToken: { token: string; clientId: string; clientSecret: string; expiresAt: number; env: 'live' } | null = null;

export function getQikinkBaseUrl(_env: 'live'): string {
  return LIVE_FULFILLMENT_BASE;
}

export function getQikinkCredentials(env: 'live', secrets: QikinkSecrets = process.env): {
  clientId: string;
  clientSecret: string;
  configured: boolean;
  env: 'live';
} {
  const clientId = secrets.QIKINK_LIVE_CLIENT_ID?.trim() || '';
  const clientSecret = secrets.QIKINK_LIVE_CLIENT_SECRET?.trim() || '';
  return {
    clientId,
    clientSecret,
    configured: clientId.length > 0 && clientSecret.length > 0,
    env,
  };
}

export function getQikinkStatusSummary(
  autoSyncEnabled: boolean,
  env: 'live',
  secrets?: QikinkSecrets
): QikinkStatusSummary {
  const { clientId, configured } = getQikinkCredentials(env, secrets);
  const masked =
    clientId.length > 6
      ? `${clientId.slice(0, 4)}••••${clientId.slice(-3)}`
      : configured
        ? 'Configured'
        : 'Not Configured';

  return {
    configured,
    env,
    baseUrl: 'Live Production Gateway',
    clientIdMasked: masked,
    autoSyncEnabled,
  };
}

export async function fetchQikinkAccessToken(env: 'live', secrets?: QikinkSecrets): Promise<string> {
  const { clientId, clientSecret, configured } = getQikinkCredentials(env, secrets);
  if (!configured) {
    throw new Error(
      'Print fulfillment API credentials are not configured in server secrets yet.'
    );
  }

  if (cachedToken && cachedToken.env === env && cachedToken.clientId === clientId
    && cachedToken.clientSecret === clientSecret && cachedToken.expiresAt > Date.now() + 60_000) {
    return cachedToken.token;
  }

  const baseUrl = getQikinkBaseUrl(env);
  const body = new URLSearchParams({
    ClientId: clientId,
    client_secret: clientSecret,
  });

  const response = await fetch(`${baseUrl}/api/token`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: body.toString(),
    signal: AbortSignal.timeout(FULFILLMENT_FETCH_TIMEOUT_MS),
  });

  const text = await response.text();
  let parsed: Record<string, unknown> = {};
  try {
    parsed = JSON.parse(text) as Record<string, unknown>;
  } catch {
    throw new Error(`Fulfillment token endpoint returned HTTP ${response.status}`);
  }

  const token =
    (typeof parsed.Accesstoken === 'string' && parsed.Accesstoken) ||
    (typeof parsed.access_token === 'string' && parsed.access_token) ||
    '';

  if (!response.ok || !token) {
    const errMsg =
      (typeof parsed.message === 'string' && sanitizeText(parsed.message, 180)) ||
      `Fulfillment authentication failed (HTTP ${response.status})`;
    throw new Error(errMsg);
  }

  cachedToken = {
    token,
    clientId,
    clientSecret,
    expiresAt: Date.now() + 50 * 60 * 1000,
    env,
  };
  return token;
}

export async function testQikinkConnection(env: 'live', secrets?: QikinkSecrets): Promise<{
  ok: boolean;
  env: 'live';
  baseUrl: string;
  message: string;
}> {
  const { configured } = getQikinkCredentials(env, secrets);
  const gatewayLabel = 'Live Production Gateway';
  if (!configured) {
    return {
      ok: false,
      env,
      baseUrl: gatewayLabel,
      message:
        'Fulfillment API credentials were not found in server secrets. Add your Client ID and Client Secret in Settings -> Secrets, then retry.',
    };
  }

  try {
    await fetchQikinkAccessToken(env, secrets);
    return {
      ok: true,
      env,
      baseUrl: gatewayLabel,
      message: 'Authenticated with Qikink Live API. Only verified paid live orders can be sent.',
    };
  } catch (err) {
    return {
      ok: false,
      env,
      baseUrl: gatewayLabel,
      message: err instanceof Error ? err.message : 'Unable to reach fulfillment API.',
    };
  }
}

export async function dispatchOrderToQikink(
  order: Order,
  env: 'live',
  _allowSimulation = false,
  secrets?: QikinkSecrets
): Promise<{
  ok: boolean;
  syncState: 'synced_live' | 'failed';
  qikinkOrderId?: string;
  uncertain?: boolean;
  message: string;
  payload: ReturnType<typeof buildQikinkOrderPayload>;
}> {
  const { clientId, configured } = getQikinkCredentials(env, secrets);
  const payload = buildQikinkOrderPayload(order, env);

  if (!payload.line_items.length) return { ok: false, syncState: 'not_synced', message: 'Fulfill this order with the canvas supplier.', payload };
  if (!configured) {
    return {
      ok: false,
      syncState: 'failed',
      message:
        'Fulfillment live API secrets are not set yet. Add your credentials in Cloudflare Settings -> Secrets.',
      payload,
    };
  }

  let submitted = false;
  try {
    const accessToken = await fetchQikinkAccessToken(env, secrets);
    const baseUrl = getQikinkBaseUrl(env);
    submitted = true;
    const response = await fetch(`${baseUrl}/api/order/create`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ClientId: clientId,
        Accesstoken: accessToken,
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(FULFILLMENT_FETCH_TIMEOUT_MS),
    });

    const rawText = await response.text();
    let parsed: Record<string, unknown> = {};
    try {
      parsed = JSON.parse(rawText) as Record<string, unknown>;
    } catch {
      parsed = {};
    }

    const providerStatus = Number(parsed.status_code ?? parsed.statusCode ?? response.status);
    if (!response.ok || providerStatus >= 400 || Boolean(parsed.error) || parsed.success === false) {
      return {
        ok: false,
        syncState: 'failed',
        uncertain: response.status >= 500 || providerStatus >= 500,
        message:
          (typeof parsed.message === 'string' && sanitizeText(parsed.message, 180)) ||
          (typeof parsed.error === 'string' && sanitizeText(parsed.error, 180)) ||
          `Fulfillment partner rejected order (status ${providerStatus})`,
        payload,
      };
    }

    const data = parsed.data && typeof parsed.data === 'object' ? parsed.data as Record<string, unknown> : {};
    const id = parsed.order_id ?? parsed.qikink_order_id ?? parsed.id
      ?? data.order_id ?? data.qikink_order_id ?? data.id;
    const partnerOrderId = typeof id === 'string' || typeof id === 'number' ? sanitizeText(String(id), 80) : '';
    if (!partnerOrderId) {
      return {
        ok: false, syncState: 'failed', uncertain: true, payload,
        message: 'Qikink returned no order ID. Check the order number in Qikink before resending.',
      };
    }
    return {
      ok: true,
      syncState: 'synced_live',
      qikinkOrderId: partnerOrderId,
      message:
        (typeof parsed.message === 'string' && sanitizeText(parsed.message, 180)) ||
        `Order pushed to Fulfillment ${env.toUpperCase()} (${partnerOrderId}).`,
      payload,
    };
  } catch {
    return {
      ok: false,
      syncState: 'failed',
      uncertain: submitted,
      message: submitted
        ? 'Qikink did not confirm the order. Check the order number in Qikink before resending.'
        : 'Qikink authentication failed. Check your server credentials and try again.',
      payload,
    };
  }
}

