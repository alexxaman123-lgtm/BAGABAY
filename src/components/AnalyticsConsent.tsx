import { useState } from 'react';
import { analyticsChoice, setAnalyticsChoice } from '../utils/analytics';

export function AnalyticsConsent() {
  const [enabled, setEnabled] = useState(() => analyticsChoice() === 'yes');

  function changeChoice(allowed: boolean) {
    setAnalyticsChoice(allowed ? 'yes' : 'no');
    setEnabled(analyticsChoice() === 'yes');
    // Unload any optional scripts already running when a visitor withdraws consent.
    if (!allowed) window.location.reload();
  }

  return <section aria-label="Privacy choices" className="py-6">
    <label className="flex items-center gap-3 cursor-pointer">
      <input type="checkbox" checked={enabled} onChange={event => changeChoice(event.target.checked)} />
      Allow optional analytics and advertising cookies
    </label>
  </section>;
}
