import { useEffect, useState } from 'react';
import { analyticsChoice, analyticsPage, setAnalyticsChoice } from '../utils/analytics';
export function AnalyticsConsent({ routeKey }: { routeKey: string }) {
  const [choice, setChoice] = useState(analyticsChoice);
  const [open, setOpen] = useState(() => !analyticsChoice());
  useEffect(() => { if (choice === 'yes') void analyticsPage(); }, [choice, routeKey]);
  function choose(value: 'yes' | 'no') {
    setAnalyticsChoice(value); setChoice(value); setOpen(false);
    if (value === 'no') window.location.reload();
  }
  if (!open) return <button type="button" className="fixed bottom-2 left-2 z-40 rounded bg-white text-neutral-900 border px-2 py-1 text-xs" onClick={() => setOpen(true)}>Privacy choices</button>;
  return <section aria-label="Privacy choices" className="fixed bottom-3 left-3 right-3 sm:right-auto sm:max-w-sm z-50 rounded-xl bg-white border p-4 text-neutral-900 shadow-lg">
    <p className="font-bold">Your privacy choices</p><p className="text-sm mt-1">Optional analytics and advertising cookies help us understand store usage. Shopping works without them.</p>
    <div className="flex gap-2 mt-3"><button type="button" className="border rounded px-3 py-2" onClick={() => choose('no')}>Decline</button><button type="button" className="bg-neutral-900 text-white rounded px-3 py-2" onClick={() => choose('yes')}>Accept optional</button></div>
    <a href="/privacy-policy" className="text-xs underline">Privacy policy</a>
  </section>;
}
