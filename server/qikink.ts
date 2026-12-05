import type { Order, QikinkStatusSummary } from '../src/types/commerce';
import { buildQikinkOrderPayload } from '../src/utils/commerceRules';
import { sanitizeText } from '../src/utils/sanitize';

const FULFILLMENT_FETCH_TIMEOUT_MS = 10_000;

const ALLOWED_FULFILLMENT_BASES = {
  sandbox: 'https://sandbox.qikink.com',
  live: 'https://api.qikink.com',
} as const;

let cachedToken: { token: string; expiresAt: number; env: 'sandbox' | 'live' } | null = null;

export function getQikinkBaseUrl(env: 'sandbox' | 'live'): string {
  return ALLOWED_FULFILLMENT_BASES[env];
}

export function getQikinkCredentials(env: 'sandbox' | 'live'): {
  clientId: string;
  clientSecret: string;
  configured: boolean;
  env: 'sandbox' | 'live';
} {
  const clientId = (process.env.QIKINK_CLIENT_ID || '').trim();
  const clientSecret = (process.env.QIKINK_CLIENT_SECRET || '').trim();
  return {
    clientId,
    clientSecret,
    configured: clientId.length > 0 && clientSecret.length > 0,
    env,
  };
}

export function getQikinkStatusSummary(
  autoSyncEnabled: boolean,
  env: 'sandbox' | 'live'
): QikinkStatusSummary {
  const { clientId, configured } = getQikinkCredentials(env);
  const masked =
    clientId.length > 6
      ? `${clientId.slice(0, 4)}••••${clientId.slice(-3)}`
      : configured
        ? 'Configured'
        : 'Not Configured';

  return {
    configured,
    env,
    baseUrl: env === 'live' ? 'Live Production Gateway' : 'Sandbox Test Gateway',
    clientIdMasked: masked,
    autoSyncEnabled,
  };
}

export async function fetchQikinkAccessToken(env: 'sandbox' | 'live'): Promise<string> {
  const { clientId, clientSecret, configured } = getQikinkCredentials(env);
  if (!configured) {
    throw new Error(
      'Print fulfillment API credentials are not configured in server secrets yet.'
    );
  }

  if (cachedToken && cachedToken.env === env && cachedToken.expiresAt > Date.now() + 60_000) {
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
    expiresAt: Date.now() + 50 * 60 * 1000,
    env,
  };
  return token;
}

export async function testQikinkConnection(env: 'sandbox' | 'live'): Promise<{
  ok: boolean;
  env: 'sandbox' | 'live';
  baseUrl: string;
  message: string;
}> {
  const { configured } = getQikinkCredentials(env);
  const gatewayLabel = env === 'live' ? 'Live Production Gateway' : 'Sandbox Test Gateway';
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
    await fetchQikinkAccessToken(env);
    return {
      ok: true,
      env,
      baseUrl: gatewayLabel,
      message: `Authenticated with Print Fulfillment ${env.toUpperCase()} API. Ready to dispatch orders.`,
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
  env: 'sandbox' | 'live',
  allowSimulation = false
): Promise<{
  ok: boolean;
  syncState: 'synced_live' | 'synced_sandbox' | 'simulated' | 'failed';
  qikinkOrderId?: string;
  message: string;
  payload: ReturnType<typeof buildQikinkOrderPayload>;
}> {
  const { clientId, configured } = getQikinkCredentials(env);
  const payload = buildQikinkOrderPayload(order, env);

  if (!configured) {
    if (allowSimulation) {
      const simId = `FP-SIM-${order.orderNumber.slice(-6)}`;
      return {
        ok: true,
        syncState: 'simulated',
        qikinkOrderId: simId,
        message: `Sandbox preview dispatch simulated (${simId}). Configure your server API secrets to transmit live requests.`,
        payload,
      };
    }

    return {
      ok: false,
      syncState: 'failed',
      message:
        'Fulfillment API secrets are not set yet. Use "Simulate Dispatch" to preview the flow or add your credentials in Settings -> Secrets.',
      payload,
    };
  }

  try {
    const accessToken = await fetchQikinkAccessToken(env);
    const baseUrl = getQikinkBaseUrl(env);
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

    if (!response.ok) {
      return {
        ok: false,
        syncState: 'failed',
        message:
          (typeof parsed.message === 'string' && sanitizeText(parsed.message, 180)) ||
          `Fulfillment partner rejected order (HTTP ${response.status})`,
        payload,
      };
    }

    const partnerOrderId = sanitizeText(
      String(parsed.order_id || parsed.id || `FP-${env.toUpperCase()}-${order.orderNumber.slice(-4)}`),
      40
    );
    return {
      ok: true,
      syncState: env === 'live' ? 'synced_live' : 'synced_sandbox',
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
      message: 'Unable to reach fulfillment API within the timeout window.',
      payload,
    };
  }
}
