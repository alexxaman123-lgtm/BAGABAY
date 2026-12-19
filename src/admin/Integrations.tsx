import { useState, useEffect } from 'react';
import { Activity, BarChart3, Truck, Save, RefreshCw } from 'lucide-react';
import type { Integrations as Config } from '../types/integrations';
import type { Desk } from './types';
import { Card, Chip, moment } from './ui';

function Switch({label,checked,change,disabled}:{label:string;checked:boolean;change:(v:boolean)=>void;disabled:boolean}) {
  return <button type="button" className="bb-switch" aria-label={label} role="switch" aria-checked={checked} disabled={disabled} onClick={()=>change(!checked)}><i/></button>;
}

export function Integrations({desk}:{desk:Desk}) {
  const [config,set] = useState<Config|null>(null), [saved,remember] = useState(''), [working,busy] = useState<'test' | 'save' | null>(null);
  const [error,fail] = useState(''), url='/api/admin/integrations';
  const send = desk.send;
  useEffect(()=>{
    let active=true;
    void send<Config>(url,'GET').then(res=>{
      if (!active) return;
      if (res.ok && res.data.shipping) { set(res.data); remember(JSON.stringify(res.data)); }
      else fail(res.data.error || 'Integrations require the Cloudflare store API.');
    });
    return ()=>{active=false;};
  },[send]);
  if (!config) return error?<p role="alert" className="adm-notice" data-bad>{error}</p>:<div className="adm-wait"><i/><i/></div>;
  const s = config.shipping, locked = !config.editable || !!working, dirty=JSON.stringify(config)!==saved;
  const apply = async (test:boolean)=>{
    busy(test ? 'test' : 'save'); fail('');
    const res = await send<Config>(url,test?'POST':'PUT',test?{}:config);
    if (res.ok && test) desk.say(res.data.message || 'Credentials verified.');
    else if (res.ok && res.data.shipping) {set(res.data);remember(JSON.stringify(res.data));desk.say('Integrations saved.');}
    else fail(res.data.error||'Could not save. Try again.');
    busy(null);
  };
  return <form className="adm-stack bb-integrations" onSubmit={e=>{e.preventDefault();void apply(false);}}>
    <div className="adm-bar"><p className="adm-lead">{config.editable?'Manage tracking and shipping for bagabay.com.':'Only the store owner can make changes.'}</p>
      <button className="adm-button adm-primary" disabled={locked||!dirty} aria-busy={working==='save'}><Save size={16}/>{working==='save'?'Saving…':'Save changes'}</button></div>
    {error && <p className="adm-notice" role="alert" data-bad>{error}</p>}
    <div className="adm-grid-2">
      <Card title="Meta Pixel" aside={<Switch label="Enable Meta Pixel" disabled={locked} checked={config.metaEnabled} change={metaEnabled=>set({...config,metaEnabled})}/>}>
        <Activity/><label className="adm-field"><span>Pixel ID</span><input disabled={locked} placeholder="Enter the numeric ID" inputMode="numeric" value={config.pixel} onChange={e=>set({...config,pixel:e.target.value.trim()})} required={config.metaEnabled} pattern="[0-9]{5,25}" maxLength={25}/></label>
        <p className="adm-note">Tracks page views and confirmed purchases for shoppers who opt in. Paste the ID from Meta Events Manager.</p>
      </Card>
      <Card title="Google Analytics 4" aside={<Switch label="Enable Google Analytics" disabled={locked} checked={config.gaEnabled} change={gaEnabled=>set({...config,gaEnabled})}/>}>
        <BarChart3/><label className="adm-field"><span>Measurement ID</span><input disabled={locked} placeholder="G-XXXXXXXXXX" value={config.ga4} onChange={e=>set({...config,ga4:e.target.value.trim().toUpperCase()})} required={config.gaEnabled} pattern="G-[A-Z0-9]{5,20}" maxLength={22}/></label>
        <p className="adm-note">Use the ID from your web data stream. Consent applies to both services. Changes take effect on the next page load.</p>
      </Card>
    </div>
    <Card title="Shiprocket" aside={<Chip tone={config.credentials?'delivered':'pending'}>{config.credentials?'Credentials installed':'Setup required'}</Chip>}>
      <Truck/>
      {!config.credentials && <p className="adm-note">Add your Shiprocket API user as <code>SHIPROCKET_API_EMAIL</code> and <code>SHIPROCKET_API_PASSWORD</code> in Cloudflare Worker secrets. Return here to test the connection.</p>}
      <button type="button" className="adm-button" disabled={locked||!config.credentials} aria-busy={working==='test'} onClick={()=>void apply(true)}><RefreshCw size={15}/>{working==='test'?'Checking…':'Test connection'}</button>
      <h3>Pickup and packing</h3>
      <label className="adm-field"><span>Pickup location name</span><input disabled={locked} value={s.pickup} placeholder="Exact name saved in Shiprocket" maxLength={80} required={s.enabled} onChange={e=>set({...config,shipping:{...s,pickup:e.target.value}})}/></label>
      <div className="bb-parcel">{(['length','breadth','height','weight'] as const).map(key=>
        <label key={key} className="adm-field"><span>{key[0].toUpperCase()+key.slice(1)} ({key==='weight'?'kg':'cm'})</span>
          <input type="number" inputMode="decimal" disabled={locked} step=".01" min={s.enabled?(key==='weight'?.01:.51):0} max="999" required={s.enabled} value={s[key] || ''} onChange={e=>set({...config,shipping:{...s,[key]:Number(e.target.value)}})}/></label>)}</div>
      <h3>Automatically create shipping orders <Switch label="Enable Shiprocket automation" disabled={locked||(!config.credentials&&!s.enabled)} checked={s.enabled} change={enabled=>set({...config,shipping:{...s,enabled}})}/></h3>
      <p className="adm-note">New paid, supplier-only orders go to Shiprocket after the six-hour cancellation window. Qikink and mixed orders stay separate. Confirm these measurements suit each packed order before enabling. Assign a courier and book pickup in Shiprocket.</p>
      {s.enabled && <p className="adm-notice">{s.since?'Active since '+moment(s.since):'Automation begins when you save.'}</p>}
    </Card>
    {dirty && <div className="adm-bar"><button type="button" className="adm-button" disabled={locked} onClick={()=>{set(JSON.parse(saved));fail('');}}>Discard changes</button>
      <button className="adm-button adm-primary" disabled={locked} aria-busy={working==='save'}>{working==='save'?'Saving…':'Save changes'}</button></div>}
    {error && <p className="adm-notice" data-bad>{error}</p>}
  </form>;
}
