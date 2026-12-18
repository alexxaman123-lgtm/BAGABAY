import { useId, useMemo, useState, type CSSProperties } from 'react';
import { ArrowDownRight, ArrowUpRight, ChartNoAxesColumn, ChartSpline, ChevronRight, IndianRupee, ShoppingBag, Users, Wallet } from 'lucide-react';
import { formatInr } from '../utils/commerceRules';
import type { Order } from '../types/commerce';
import type { Desk } from './types';
import { audience, before, buckets, totals, within, type AudienceUnit, type Dimension, type Span } from './stats';
import { buyer, Card, Empty, moment, Sheet, shortInr, Tabs, Thumb } from './ui';
import { curve, TimeChart } from './charts';

const palette = ['#ad91ff','#49ddbd','#ffae72','#70afff','#ff84b5','#e3d267','#68ccc9','#7c88fa','#ff906e','#baeb99','#88909d'];
const tint = (i:number) => ({ '--accent':palette[i%palette.length] }) as CSSProperties;
const num = (n:number) => n.toLocaleString('en-IN');
const metrics = [
  {name:'Total revenue', field:'revenue', icon:IndianRupee, fmt:formatInr},
  {name:'Orders',field:'orders',icon:ShoppingBag,fmt:num},
  {name:'Customers',field:'customers',icon:Users,fmt:num},
  {name:'Avg. order value',field:'average',icon:Wallet,fmt:formatInr},
] as const;

function Spark({values}:{values:number[]}) {
  const id = useId(), max = Math.max(1,...values), min = Math.min(...values);
  const d = curve(values.map((v,i)=>[i*100/Math.max(1,values.length-1),30-26*(v-min)/Math.max(1,max-min)]));
  return <svg viewBox="0 0 100 36" className="bb-spark" aria-hidden>
    <defs><linearGradient id={id} x2="0%" y2="100%"><stop stopColor="var(--accent)" stopOpacity=".34"/><stop offset="100%" stopColor="var(--accent)" stopOpacity="0"/></linearGradient></defs>
    <path d={d+'V36H0Z'} fill={'url(#'+id+')'}/><path d={d} fill="none" stroke="var(--accent)" strokeWidth="1.8" strokeLinecap="round"/>
  </svg>;
}

export function Performance({orders,span,all}:{orders:Order[];span:Span;all:boolean}) {
  const [index,select] = useState(0), [bars,setBars] = useState(false), [compare,setCompare] = useState(true);
  const data = useMemo(()=>{
    const prev = before(span), shift = span.to - span.from + 1;
    const points = buckets(span).map(bucket=>({
      key:String(bucket.from),label:bucket.label, now:totals(within(orders,bucket)),
      previous:totals(within(orders,{from:bucket.from-shift,to:bucket.to-shift}))
    }));
    return {now:totals(within(orders,span)), was:totals(within(orders,prev)),points};
  },[orders,span.from,span.to]);
  const metric = metrics[index], money = metric.fmt===formatInr;
  const points = data.points.map(p=>({key:p.key,label:p.label,value:p.now[metric.field],previous:p.previous[metric.field]}));
  return <>
    <div className="bb-kpis">{metrics.map(({name,field,icon:Icon,fmt},i)=>{
      const was = data.was[field], change = !all && was ? Math.round((data.now[field]-was)/was*1000)/10 : null;
      return <button type="button" key={name} aria-pressed={i===index} onClick={()=>select(i)} style={tint(i)}>
        <span><i><Icon size={16}/></i>{name}</span>
        <strong>{fmt(data.now[field])}</strong>
        <div>{change===null ? <small>{all?'All time':'No prior data'}</small> :
          <b data-fall={change<0 || undefined} title="Change from previous period">{change<0?<ArrowDownRight size={14}/>:<ArrowUpRight size={14}/>}{Math.abs(change)}%</b>}
          <Spark values={data.points.map(p=>p.now[field])}/>
        </div>
      </button>;
    })}</div>
    <div className="bb-trend" style={tint(index)}>
      <Card title={['Revenue','Order','Customer','Order value'][index]+' trend'} aside={<div className="bb-chart-tools">
        {!all && <button className="bb-compare" aria-pressed={compare} onClick={()=>setCompare(!compare)}><i/>Compare</button>}
        <button className="adm-icon" onClick={()=>setBars(false)} aria-pressed={!bars} aria-label="Line chart"><ChartSpline size={17}/></button>
        <button className="adm-icon" onClick={()=>setBars(true)} aria-pressed={bars} aria-label="Bar chart"><ChartNoAxesColumn size={17}/></button>
      </div>}>
        <div className="bb-legend"><span>This period</span>{!all && compare && <span>Previous period</span>}</div>
        <TimeChart key={metric.field+span.from+span.to} title={metric.name} points={points} kind={bars?'columns':'line'} format={metric.fmt} tick={money?shortInr:num} compare={!all && compare}/>
      </Card>
    </div>
  </>;
}

const percent = (v:number) => (v<.1 && v>0 ? '<0.1' : String(+v.toFixed(1)))+'%';
export function Audience({desk,orders,region=false,expanded=false}:{desk:Desk;orders:Order[];region?:boolean;expanded?:boolean}) {
  const [dimension,setDimension] = useState<Dimension>(region?'province':'source'), [unit,setUnit] = useState<AudienceUnit>('customers');
  const [hover,setHover] = useState(-1), [selected,setSelected] = useState(''), [showAll,setShowAll] = useState(false);
  const {total,rows} = useMemo(()=>audience(orders,unit,dimension),[orders,unit,dimension]);
  const detail = rows.find(r=>r.label===selected), fmt = unit==='revenue'?formatInr:num;
  const pick = <select aria-label={region?'Region metric':'Channel metric'} value={unit} onChange={e=>{setUnit(e.target.value as AudienceUnit);setHover(-1);}}>
    <option value="customers">Customers</option><option value="orders">Paid orders</option><option value="revenue">Revenue</option>
  </select>;
  let offset=0;
  return <div className={'bb-audience '+(region?'bb-regions':'bb-channels')}>
    <Card title={region?'Top regions':'Acquisition'} aside={pick}>
      {region && <Tabs label="Geography" value={dimension} onChange={setDimension} options={[{id:'province',label:'States'},{id:'city',label:'Cities'}]}/>}
      {!region && <div className="bb-ring">
        <svg viewBox="0 0 120 120" aria-hidden><circle r="50" cx="60" cy="60" stroke="var(--soft)" fill="none" strokeWidth="13"/>
          {rows.map((r,i)=>{
            const start = offset; offset+=r.percent; const gap = rows.length>1?Math.min(1.1,r.percent*.25):0;
            return <circle key={r.label} transform="rotate(-90 60 60)" r="50" cx="60" cy="60" pathLength="100" fill="none" stroke={palette[i%palette.length]}
              strokeWidth={hover===i?16:13} strokeDasharray={String(Math.max(0,r.percent-gap))+' 100'} strokeDashoffset={-start-gap/2} opacity={hover<0||hover===i?1:.48}
              onPointerEnter={()=>setHover(i)} onPointerLeave={()=>setHover(-1)} onClick={()=>setSelected(r.label)}/>;
          })}
        </svg>
        <div><strong>{rows[hover]?percent(rows[hover].percent):unit==='revenue'?shortInr(total):num(total)}</strong><small>{rows[hover]?.label || (unit==='orders'?'Paid orders':unit==='customers'?'Customers':'Revenue')}</small></div>
      </div>}
      {!rows.length ? <Empty>No paid orders in this period.</Empty> :
        <div className="bb-ranks">{rows.slice(0,expanded||showAll?rows.length:5).map((r,i)=>
          <button type="button" key={r.label} style={tint(i)} onPointerEnter={()=>setHover(i)} onPointerLeave={()=>setHover(-1)} onClick={()=>setSelected(r.label)}>
            <i/><span>{r.label}</span><small>{fmt(r.amount)}</small><b>{percent(r.percent)}</b>{region && <div><i style={{width:r.percent+'%'}}/></div>}
          </button>)}</div>}
      {rows.length>5&&!expanded && <button className="adm-link" onClick={()=>setShowAll(!showAll)}>{showAll?'Show less':'View all '+rows.length}<ChevronRight size={14}/></button>}
      {expanded && <p className="adm-note">{region?'Based on shipping addresses.':'Based on consented campaign tags and referrals. Missing sources appear as Unknown.'} {unit==='customers'?'Each email counts once, using its earliest paid order in this period.':'Includes verified payments only.'}</p>}
    </Card>
    {detail && <Sheet title={detail.label} onClose={()=>setSelected('')}><div className="adm-sheet-body">
      <p>{fmt(detail.amount)} {unit==='revenue'?'in revenue':unit} · {percent(detail.percent)} of this period</p>
      <p className="adm-note">{unit==='customers'?'First paid order per email in this period.':'Verified paid orders in this period.'}</p>
      <ul className="adm-list">{detail.orders.slice().reverse().map(o=><li key={o.id}><button onClick={()=>{setSelected('');desk.openOrder(o.id);}}><Thumb src={o.items[0]?.imageUrl}/><span>{buyer(o)}<small>#{o.orderNumber} · {moment(o.createdAt)}</small></span><b>{formatInr(o.totalInr)}</b><ChevronRight size={14}/></button></li>)}</ul>
    </div></Sheet>}
  </div>;
}
