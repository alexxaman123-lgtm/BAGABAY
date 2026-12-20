import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import type { OrderStatus, PrintSizeKey } from '../types/commerce';
import { formatInr } from '../utils/commerceRules';

interface TrackedOrderSummary {
  orderNumber: string;
  shipment?: { carrier: string; trackingNumber: string };
  status: OrderStatus;
  stageEvents?: {status: OrderStatus; at: string}[];
  createdAt: string;
  totalInr: number;
  gateway: string;
  items: Array<{ title: string; size: PrintSizeKey; quantity: number }>;
}


const stages = ['Order confirmed','Being printed','Ready to dispatch','Dispatched','Delivered'];
const states: Record<OrderStatus,[number,string]> = {
  pending: [0,'We’ve received your order.'],
  synced_to_qikink: [0,'Your canvas is in the print queue.'],
  in_production: [1,'Your canvas is being printed.'],
  ready_to_dispatch: [2,'Your canvas is ready for the courier.'],
  shipped: [3,'Your order is on the way!'],
  delivered: [4,'Your canvas has been delivered.'],
  cancelled: [-1,'This order has been cancelled.'],
};
const date = (value:string) => new Date(value).toLocaleString('en-IN',{day:'numeric',month:'short',hour:'numeric',minute:'2-digit',timeZone:'Asia/Kolkata'});

function Journey({order}:{order:TrackedOrderSummary}) {
  const [now, message] = states[order.status] ?? [-1,'Please contact us for an update.'];
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => { title.current?.focus({ preventScroll: true }); }, []);
  return <section aria-label="Order timeline" className="rounded-2xl p-4 sm:p-5 border border-[var(--g-edge)] text-[var(--g-ink)]">
    <p className="text-xs font-bold tracking-wider text-[#D8BE91]">#{order.orderNumber}</p>
    <h3 ref={title} tabIndex={-1} role="status" aria-atomic="true" className="font-display text-xl mt-2 mb-3">{message}</h3>
    {now >= 0 && <ol className="mb-4" aria-label="Delivery progress">
      {stages.map((label,i)=>{
        const when = i === 0 ? order.createdAt : order.stageEvents?.slice().reverse().find(s=>states[s.status]?.[0]===i)?.at;
        return <li key={label} aria-current={i===now?'step':undefined} className="flex relative items-center gap-3 min-h-10 text-sm">
          {i < stages.length-1 && <span aria-hidden className={'absolute top-1/2 h-full left-[11px] w-px '+(i<now?'bg-[var(--g-wine)]':'bg-[var(--g-line)]')}/>}
          <span aria-hidden className={'relative flex items-center justify-center w-6 h-6 shrink-0 rounded-full border text-xs motion-safe:transition-colors '+(i<=now?'border-[var(--g-wine)] bg-[var(--g-wine)] text-white':'border-[var(--g-edge)] bg-[var(--bb-shell)]')}>{i<now?'✓':i+1}</span>
          <span className={i===now?'font-bold text-[var(--g-wine)]':'text-[#F7F2E9]/85'}>{label}</span>
          {when && i<=now && <time className="ml-auto text-right text-[11px] opacity-80" dateTime={when}>{date(when)}</time>}
        </li>;
      })}
    </ol>}
    {order.shipment && now>=0 && <p className="rounded-lg bg-black/5 p-3 text-sm [overflow-wrap:anywhere]">{order.shipment.carrier} · AWB {order.shipment.trackingNumber}</p>}
    <p className="text-xs leading-relaxed my-3 [overflow-wrap:anywhere]">{order.items.map(i=>i.quantity+' × '+i.title+' ('+i.size+')').join(', ')}</p>
    <p className="text-sm font-semibold">{formatInr(order.totalInr)} · {order.gateway}</p>
    <a className="inline-flex items-center min-h-11 text-sm text-[#D8BE91] underline" href="mailto:hello@bagabay.com">Need help with your canvas?</a>
  </section>;
}

export function OrderTracker() {
  const [trackInput, setTrackInput] = useState('');
  const [trackContact, setTrackContact] = useState('');
  const [trackLoading, setTrackLoading] = useState(false);
  const [result, setResult] = useState<TrackedOrderSummary>();
  const [error, fail] = useState('');
  const [refresh, repeat] = useState(0);
  const [verified, setVerified] = useState<{orderNumber:string; contact:string}>();
  const orderField = useRef<HTMLInputElement>(null);
  const restoringFocus = useRef(false);
  useLayoutEffect(() => {
    if (!result && restoringFocus.current) {
      restoringFocus.current = false;
      orderField.current?.focus();
    }
  }, [result]);
  const done = result?.status==='delivered' || result?.status==='cancelled';
  useEffect(()=>{
    if(!verified) return;
    const ctrl=new AbortController();
    let running=false;
    let hasResult = Boolean(result);
    const lookup=async (background=false)=>{
      if (running || (background && document.visibilityState!=='visible')) return;
      running=true;
      if(!background) setTrackLoading(true);
      try {
        const res=await fetch('/api/orders/lookup',{method:'POST',headers:{'Content-Type':'application/json'},
          body:JSON.stringify(verified),signal:ctrl.signal,cache:'no-store'});
        const data=await res.json() as TrackedOrderSummary & {error?:string};
        if(ctrl.signal.aborted) return;
        if(!res.ok || data.orderNumber!==verified.orderNumber) {
          if(!hasResult || [400,401,403,404].includes(res.status)) { setResult(undefined); setVerified(undefined); }
          fail(data.error || 'Could not verify your order. Please try again.');
        } else { hasResult=true; setResult(data); fail(''); }
      } catch {
        if(!ctrl.signal.aborted) {
          if(!hasResult) setVerified(undefined);
          fail('Could not refresh tracking. Please try again.');
        }
      }
      finally {running=false; if(!ctrl.signal.aborted) setTrackLoading(false);}
    };
    if (!done) void lookup();
    const timer=done ? undefined : window.setInterval(()=>void lookup(true),90000);
    return ()=>{ctrl.abort();window.clearInterval(timer);};
  },[verified,refresh,done]);
  const handleTrackOrder=(e:FormEvent)=>{
    e.preventDefault();
    const orderNumber=trackInput.trim().replace(/^#/,'').toUpperCase(),contact=trackContact.trim();
    if(!orderNumber || !contact){fail('Enter your order number and checkout email or mobile number.');return;}
    fail('');setVerified({orderNumber,contact});
  };
  return <div className="space-y-4">
    {error && <p role="alert" className="text-sm p-3 rounded-lg bg-[#71342F] text-white">{error}{result?' Showing the last confirmed update.':''}</p>}
    {result ? <>
      <Journey order={result}/>
      {!done && <p className="text-xs text-[#F7F2E9]/80">Checks every 90 seconds while you’re here. Times are in IST.</p>}
      <div className="flex flex-wrap gap-4">
        {!done && <button type="button" className="text-sm font-semibold min-h-11 text-[#D8BE91]" disabled={trackLoading} onClick={()=>repeat(x=>x+1)}>{trackLoading?'Checking…':'Refresh status'}</button>}
        <button type="button" className="text-sm min-h-11 underline" onClick={()=>{
          setVerified(undefined);setResult(undefined);fail('');setTrackLoading(false);setTrackInput('');setTrackContact('');
          restoringFocus.current = true;
        }}>Track another order</button>
      </div>
    </> : (
            <div className="space-y-5">
              <p className="text-xs text-[#F7F2E9]/70 leading-relaxed">
                Enter your BAGABAY order number and the email address or 10-digit mobile number used at checkout to verify and check your order status.
              </p>

              <form onSubmit={handleTrackOrder} className="space-y-3">
                <div>
                  <label htmlFor="account-order-lookup" className="block text-xs font-semibold mb-1.5">
                    Order Number
                  </label>
                  <input
                    ref={orderField} id="account-order-lookup"
                    type="text"
                    readOnly={trackLoading} required
                    maxLength={20}
                    value={trackInput}
                    onChange={(e) => setTrackInput(e.target.value)}
                    placeholder="BB2612XXXXXX"
                    className="w-full h-11 px-3 rounded-[10px] bg-[#302925] border border-[#F7F2E9]/25 text-base font-semibold uppercase text-[#F7F2E9] placeholder:text-[#F7F2E9]/35 focus-visible:outline-2 focus-visible:outline-[var(--g-wine)]"
                  />
                </div>
                <div>
                  <label htmlFor="account-order-contact" className="block text-xs font-semibold mb-1.5">
                    Checkout Email or Mobile Number
                  </label>
                  <input
                    id="account-order-contact"
                    type="text"
                    readOnly={trackLoading} required
                    maxLength={120}
                    value={trackContact}
                    onChange={(e) => setTrackContact(e.target.value)}
                    placeholder="you@example.in or 9876543210"
                    className="w-full h-11 px-3 rounded-[10px] bg-[#302925] border border-[#F7F2E9]/25 text-base text-[#F7F2E9] placeholder:text-[#F7F2E9]/35 focus-visible:outline-2 focus-visible:outline-[var(--g-wine)]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={trackLoading}
                  className="w-full h-11 rounded-[10px] bg-[var(--g-ink)] text-white text-xs font-bold tracking-wider uppercase hover:bg-[var(--g-wine)] transition-colors"
                >
                  {trackLoading ? 'Verifying...' : 'Check Order Status'}
                </button>
              </form>
            </div>
    )}
  </div>;
}
