import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Code2, RefreshCw, Server, XCircle } from 'lucide-react';
import type { Order, Product, QikinkOrderPayload, QikinkStatusSummary } from '../types/commerce';
import { buildQikinkOrderPayload, formatInr } from '../utils/commerceRules';

interface AdminQikinkPanelProps {
  token: string;
  qikink: QikinkStatusSummary;
  products: Product[];
  orders: Order[];
  onRefresh: () => void;
}

export function AdminQikinkPanel({
  token,
  qikink,
  products,
  orders,
  onRefresh,
}: AdminQikinkPanelProps) {
  const [testing, setTesting] = useState<'sandbox' | 'live' | null>(null);
  const [testResult, setTestResult] = useState<{
    ok: boolean;
    message: string;
    baseUrl: string;
  } | null>(null);
  const [creatingTest, setCreatingTest] = useState(false);
  const testKey = useRef<string | null>(null);
  const [togglingAuto, setTogglingAuto] = useState(false);
  const [selectedOrderId, setSelectedOrderId] = useState<string>(orders[0]?.id || '');

  const previewOrder = orders.find((o) => o.id === selectedOrderId) || orders[0] || null;
  const [sandboxPreview, setSandboxPreview] = useState<{ id: string; payload: QikinkOrderPayload | null } | null>(null);
  const previewId = previewOrder?.id;
  useEffect(() => {
    if (!qikink.sandboxOnly || !previewId) return;
    const controller = new AbortController();
    fetch(`/api/admin/orders/${encodeURIComponent(previewId)}/qikink-payload`, {
      headers: { Authorization: `Bearer ${token}` },
      signal: controller.signal,
    }).then(async (response) => {
      const data = response.ok ? await response.json() as { payload: QikinkOrderPayload } : null;
      if (!controller.signal.aborted) setSandboxPreview({ id: previewId, payload: data?.payload ?? null });
    }).catch(() => {
      if (!controller.signal.aborted) setSandboxPreview({ id: previewId, payload: null });
    });
    return () => controller.abort();
  }, [previewId, qikink.sandboxOnly, token]);

  const rawPayload = qikink.sandboxOnly
    ? sandboxPreview?.id === previewId ? sandboxPreview?.payload : null
    : previewOrder ? buildQikinkOrderPayload(previewOrder, qikink.env) : null;
  const previewPayload = rawPayload
    ? {
        order_number: rawPayload.order_number,
        partner_shipping: rawPayload.qikink_shipping,
        gateway: rawPayload.gateway,
        total_order_value: rawPayload.total_order_value,
        line_items: rawPayload.line_items,
        shipping_address: rawPayload.shipping_address,
      }
    : null;

  const handleTestConnection = async (environment: 'sandbox' | 'live') => {
    setTesting(environment);
    setTestResult(null);
    try {
      const res = await fetch('/api/admin/qikink/test', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ environment }),
      });
      const data = (await res.json()) as { ok: boolean; message: string; baseUrl: string };
      setTestResult(data);
    } catch {
      setTestResult({
        ok: false,
        baseUrl: '',
        message: 'Network error contacting backend fulfillment test endpoint.',
      });
    } finally {
      setTesting(null);
    }
  };

  const handleCreateSandboxOrder = async () => {
    setCreatingTest(true);
    setTestResult(null);
    testKey.current ??= crypto.randomUUID();
    try {
      const response = await fetch('/api/admin/orders/sandbox', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Idempotency-Key': testKey.current },
      });
      const result = (await response.json()) as { order?: Order; error?: string };
      if (!response.ok || !result.order) {
        setTestResult({ ok: false, message: result.error || 'Could not create the sandbox order.', baseUrl: '' });
        return;
      }
      testKey.current = null;
      setSelectedOrderId(result.order.id);
      setTestResult({ ok: true, message: `Test order #${result.order.orderNumber} saved. Open it in Orders to send it to Qikink Sandbox.`, baseUrl: '' });
      onRefresh();
    } catch {
      setTestResult({ ok: false, message: 'Could not confirm the saved test order. Try again.', baseUrl: '' });
    } finally {
      setCreatingTest(false);
    }
  };

  const handleToggleAutoSync = async () => {
    setTogglingAuto(true);
    try {
      await fetch('/api/admin/qikink/settings', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ autoSyncEnabled: !qikink.autoSyncEnabled }),
      });
      onRefresh();
    } finally {
      setTogglingAuto(false);
    }
  };

  const handleSwitchEnv = async (nextEnv: 'sandbox' | 'live') => {
    if (nextEnv === qikink.env) return;
    setTogglingAuto(true);
    setTestResult(null);
    try {
      await fetch('/api/admin/qikink/settings', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ env: nextEnv }),
      });
      onRefresh();
    } finally {
      setTogglingAuto(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Connection Overview & Controls */}
      <div className="bg-white rounded-xl border border-neutral-200 p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-neutral-200">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-neutral-950 text-[#FFD426] flex items-center justify-center shrink-0">
              <Server className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-extrabold text-neutral-950">
                Print Fulfillment Open API
              </h2>
              <p className="text-xs text-neutral-600 mt-0.5">
                Server-side token exchange (<span className="font-mono">POST /api/token</span>) and order dispatch (<span className="font-mono">POST /api/order/create</span>) for 8×12, 16×20, and 20×30 prints.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
          {qikink.sandboxOnly && (
            <button type="button" onClick={handleCreateSandboxOrder}
              disabled={creatingTest || !qikink.sandboxSkuConfigured}
              className="h-10 px-4 rounded-xl border border-neutral-300 disabled:opacity-60 text-xs font-bold">
              {creatingTest ? 'Creating…' : 'Create Sandbox Test Order'}
            </button>
          )}
          <button
            type="button"
            onClick={() => handleTestConnection('sandbox')}
            disabled={testing !== null}
            className="h-10 px-4 rounded-xl bg-[#141210] hover:bg-neutral-800 disabled:opacity-60 text-white text-xs font-bold inline-flex items-center gap-2 whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${testing === 'sandbox' ? 'animate-spin' : ''}`} />
            {testing === 'sandbox' ? 'Testing Sandbox...' : 'Test Sandbox Connection'}
          </button>
          <button type="button" onClick={() => handleTestConnection('live')}
            disabled={testing !== null || !qikink.liveCredentialsConfigured}
            className="h-10 px-4 rounded-xl border border-neutral-300 disabled:opacity-60 text-xs font-bold">
            {testing === 'live' ? 'Testing Live Token...' : 'Test Live Credentials (No Order)'}
          </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 pt-5">
          <div>
            <p className="text-xs text-neutral-500">Credential Status</p>
            <p
              className={`text-sm font-bold mt-1 ${
                qikink.configured ? 'text-emerald-700' : 'text-amber-700'
              }`}
            >
              {qikink.configured ? 'Connected via Secrets' : 'Awaiting Server Secrets'}
            </p>
          </div>
          <div>
            <p className="text-xs text-neutral-500">Environment</p>
            {qikink.sandboxOnly ? <p className="text-sm font-bold mt-1">Sandbox</p> : (
            <div className="mt-1 inline-flex rounded-lg border border-neutral-300 overflow-hidden">
              <button
                type="button"
                disabled={togglingAuto}
                onClick={() => handleSwitchEnv('sandbox')}
                className={`h-7 px-2.5 text-xs font-bold transition-colors ${
                  qikink.env === 'sandbox'
                    ? 'bg-[#141210] text-[#FFD426]'
                    : 'bg-white text-neutral-600 hover:bg-neutral-50'
                }`}
              >
                Sandbox
              </button>
              <button
                type="button"
                disabled={togglingAuto}
                onClick={() => handleSwitchEnv('live')}
                className={`h-7 px-2.5 text-xs font-bold transition-colors border-l border-neutral-300 ${
                  qikink.env === 'live'
                    ? 'bg-emerald-700 text-white'
                    : 'bg-white text-neutral-600 hover:bg-neutral-50'
                }`}
              >
                Live
              </button>
            </div>
            )}
          </div>
          <div>
            <p className="text-xs text-neutral-500">Client ID (Masked)</p>
            <p className="text-sm font-mono text-neutral-900 mt-1">{qikink.clientIdMasked}</p>
          </div>
          {!qikink.sandboxOnly && (
          <div>
            <p className="text-xs text-neutral-500">Auto-Push New Orders</p>
            <div className="mt-1 flex items-center gap-2">
              <button
                type="button"
                role="switch"
                aria-checked={qikink.autoSyncEnabled}
                disabled={togglingAuto}
                onClick={handleToggleAutoSync}
                className={`h-7 px-3 rounded-lg text-xs font-bold border transition-colors ${
                  qikink.autoSyncEnabled
                    ? 'bg-emerald-700 text-white border-emerald-700'
                    : 'bg-neutral-100 text-neutral-700 border-neutral-300'
                }`}
              >
                {qikink.autoSyncEnabled ? 'Enabled' : 'Manual Review'}
              </button>
            </div>
          </div>
          )}
        </div>

        {qikink.sandboxOnly && !qikink.sandboxSkuConfigured && (
          <p className="mt-4 text-sm text-neutral-600">Set QIKINK_SANDBOX_SKU in Cloudflare to create a test order.</p>
        )}
        {qikink.sandboxOnly && !qikink.liveCredentialsConfigured && (
          <p className="mt-4 text-sm text-neutral-600">Add QIKINK_LIVE_CLIENT_ID and QIKINK_LIVE_CLIENT_SECRET as separate Cloudflare secrets for a live authentication check. Live order dispatch stays disabled.</p>
        )}
        {testResult && (
          <div
            role="status"
            className={`mt-5 p-4 rounded-xl border text-xs flex items-start gap-2.5 ${
              testResult.ok
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : 'bg-amber-50 border-amber-200 text-amber-900'
            }`}
          >
            {testResult.ok ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
            ) : (
              <XCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            )}
            <div>
              <p className="font-semibold">{testResult.ok ? 'Success' : 'Action Required'}</p>
              <p className="mt-0.5 leading-relaxed">{testResult.message}</p>
            </div>
          </div>
        )}
      </div>

      {/* Step-by-Step Setup & Launch Blueprint */}
      {!qikink.sandboxOnly && (
        <div className="bg-white rounded-xl border border-neutral-200 p-6">
          <h3 className="font-display text-base font-extrabold text-neutral-950">
            How to Connect Your Print Fulfillment Partner & Go Live
          </h3>
          <p className="text-xs text-neutral-600 mt-1">
            API credentials remain strictly on the server (never exposed in browser code). Follow these 4 steps to connect your Sandbox and Live credentials:
          </p>

          <ol className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <li className="p-4 rounded-xl bg-neutral-50 border border-neutral-200 space-y-1">
              <p className="font-bold text-neutral-950">01. Configure Server API Secrets</p>
              <p className="text-neutral-600 leading-relaxed">
                In Settings → Secrets, store your print partner Client ID and Client Secret so the backend can authenticate automatically.
              </p>
            </li>
            <li className="p-4 rounded-xl bg-neutral-50 border border-neutral-200 space-y-1">
              <p className="font-bold text-neutral-950">02. Mirror 8×12, 16×20 & 20×30 SKUs</p>
              <p className="text-neutral-600 leading-relaxed">
                Create your poster designs in your print partner dashboard for each size using the exact SKUs listed below (e.g.{' '}
                <code className="font-mono text-neutral-900">BB-NAV-20X30</code>). Sandbox and Live maintain separate product catalogs.
              </p>
            </li>
            <li className="p-4 rounded-xl bg-neutral-50 border border-neutral-200 space-y-1">
              <p className="font-bold text-neutral-950">03. Test Sandbox Order Dispatch</p>
              <p className="text-neutral-600 leading-relaxed">
                Place a test order on the BagaBay Storefront, open the Orders tab, and click{' '}
                <strong>Push to Fulfillment</strong>. BagaBay enforces ≤15-character order numbers and stringified price/quantity payloads.
              </p>
            </li>
            <li className="p-4 rounded-xl bg-neutral-50 border border-neutral-200 space-y-1">
              <p className="font-bold text-neutral-950">04. Switch to Live When Approved</p>
              <p className="text-neutral-600 leading-relaxed">
                Once your Live API credentials are approved, update your server secrets and flip the{' '}
                <strong>Sandbox / Live</strong> switch above to <strong>Live</strong>.
              </p>
            </li>
          </ol>
        </div>
      )}

      {/* SKU Mapping Table + Live Payload Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white rounded-xl border border-neutral-200 overflow-hidden">
          <div className="px-5 py-4 border-b border-neutral-200">
            <h3 className="font-display text-sm font-extrabold text-neutral-950">
              Active Fulfillment SKU Mapping (3 Core Sizes)
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-neutral-50 border-b border-neutral-200 text-neutral-600">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Artwork</th>
                  <th className="px-4 py-2.5 font-semibold">8×12 in</th>
                  <th className="px-4 py-2.5 font-semibold">16×20 in</th>
                  <th className="px-4 py-2.5 font-semibold">20×30 in</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {products.map((product) => (
                  <tr key={product.id} className="hover:bg-neutral-50">
                    <td className="px-4 py-3 font-medium text-neutral-950">{product.title}</td>
                    <td className="px-4 py-3 font-mono text-neutral-700 tabular-nums">
                      <div>{product.variants['8x12'].qikinkSku}</div>
                      <div className="text-[11px] text-neutral-500">
                        {formatInr(product.variants['8x12'].priceInr)}
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono text-neutral-700 tabular-nums">
                      <div>{product.variants['16x20'].qikinkSku}</div>
                      <div className="text-[11px] text-neutral-500">
                        {formatInr(product.variants['16x20'].priceInr)}
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono text-neutral-700 tabular-nums">
                      <div>{product.variants['20x30'].qikinkSku}</div>
                      <div className="text-[11px] text-neutral-500">
                        {formatInr(product.variants['20x30'].priceInr)}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white rounded-xl border border-neutral-200 overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-neutral-200 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Code2 className="w-4 h-4 text-[#BC1E22]" />
              <h3 className="font-display text-sm font-extrabold text-neutral-950">
                Fulfillment Payload Preview
              </h3>
            </div>
            {orders.length > 0 && (
              <select
                aria-label="Choose order for payload preview"
                value={previewOrder?.id || ''}
                onChange={(e) => setSelectedOrderId(e.target.value)}
                className="h-8 px-2 rounded-lg border border-neutral-300 text-xs font-mono bg-white"
              >
                {orders.map((o) => (
                  <option key={o.id} value={o.id}>
                    #{o.orderNumber}
                  </option>
                ))}
              </select>
            )}
          </div>
          <div className="p-4 bg-[#141210] text-neutral-100 flex-1 overflow-x-auto">
            <p className="text-[11px] font-mono text-[#FFD426] mb-2">
              POST /api/order/create ({qikink.env.toUpperCase()})
            </p>
            <pre className="text-[11px] font-mono leading-relaxed text-neutral-200 whitespace-pre-wrap">
              {previewPayload
                ? JSON.stringify(previewPayload, null, 2)
                : 'Place an order to preview its Print Fulfillment API JSON payload.'}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
}

