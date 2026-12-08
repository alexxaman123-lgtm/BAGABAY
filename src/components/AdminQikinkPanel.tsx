import { useEffect, useState } from 'react';
import { CheckCircle2, Code2, RefreshCw, Server, XCircle } from 'lucide-react';
import type { Order, Product, QikinkOrderPayload, QikinkStatusSummary } from '../types/commerce';
import { formatInr } from '../utils/commerceRules';

interface AdminQikinkPanelProps {
  token: string;
  qikink: QikinkStatusSummary;
  products: Product[];
  orders: Order[];
  onRefresh: () => void;
}

export function AdminQikinkPanel({ token, qikink, products, orders }: AdminQikinkPanelProps) {
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [selectedOrderId, setSelectedOrderId] = useState(orders[0]?.id || '');
  const previewOrder = orders.find((o) => o.id === selectedOrderId) || orders[0] || null;
  const previewId = previewOrder?.id;
  const [preview, setPreview] = useState<{ id: string; payload: QikinkOrderPayload | null } | null>(null);
  useEffect(() => {
    if (!previewId) return;
    const controller = new AbortController();
    fetch(`/api/admin/orders/${encodeURIComponent(previewId)}/qikink-payload`, {
      headers: { Authorization: `Bearer ${token}` }, signal: controller.signal,
    }).then(async (response) => {
      const data = response.ok ? await response.json() as { payload: QikinkOrderPayload } : null;
      if (!controller.signal.aborted) setPreview({ id: previewId, payload: data?.payload ?? null });
    }).catch(() => {
      if (!controller.signal.aborted) setPreview({ id: previewId, payload: null });
    });
    return () => controller.abort();
  }, [previewId, token]);
  const rawPayload = preview?.id === previewId ? preview.payload : null;
  const previewPayload = rawPayload ? {
    order_number: rawPayload.order_number,
    partner_shipping: rawPayload.qikink_shipping,
    gateway: rawPayload.gateway,
    total_order_value: rawPayload.total_order_value,
    line_items: rawPayload.line_items,
    shipping_address: rawPayload.shipping_address,
  } : null;

  const handleTestConnection = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const res = await fetch('/api/admin/qikink/test', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ environment: 'live' }),
      });
      const data = await res.json() as { ok: boolean; message: string; error?: string };
      setTestResult({ ok: res.ok && data.ok, message: data.message || data.error || 'Unable to test the live connection.' });
    } catch {
      setTestResult({ ok: false, message: 'Network error contacting the fulfillment API.' });
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-xl border border-neutral-200 p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-neutral-950 text-[#FFD426] flex items-center justify-center shrink-0"><Server className="w-5 h-5" /></div>
            <div>
              <h2 className="font-display text-lg font-extrabold text-neutral-950">Qikink Live Fulfillment</h2>
              <p className="text-xs text-neutral-600 mt-0.5">
                Live credentials stay on the server. Only verified paid Razorpay live orders can be sent for fulfillment.
              </p>
            </div>
          </div>
          <button type="button" onClick={handleTestConnection} disabled={testing || !qikink.configured}
            className="h-10 px-4 rounded-xl bg-[#141210] disabled:opacity-60 text-white text-xs font-bold inline-flex items-center gap-2">
            <RefreshCw className={`w-3.5 h-3.5 ${testing ? 'animate-spin' : ''}`} />
            {testing ? 'Testing Live Connection…' : 'Test Live Connection (No Order)'}
          </button>
        </div>
        <div className="flex flex-wrap gap-6 pt-5 mt-5 border-t border-neutral-200 text-xs">
          <div><p className="text-neutral-500">Credential status</p><p className="font-bold mt-1">{qikink.configured ? 'Configured' : 'Add live credentials in Cloudflare'}</p></div>
          <div><p className="text-neutral-500">Environment</p><p className="font-bold mt-1">Live</p></div>
          <div><p className="text-neutral-500">Client ID (masked)</p><p className="font-mono mt-1">{qikink.clientIdMasked}</p></div>
        </div>
        {testResult && <div role="status" className={`mt-5 p-4 rounded-xl border text-xs flex gap-2 ${testResult.ok ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-amber-50 border-amber-200 text-amber-900'}`}>
          {testResult.ok ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <XCircle className="w-4 h-4 shrink-0" />}
          <p>{testResult.message}</p>
        </div>}
      </div>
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

