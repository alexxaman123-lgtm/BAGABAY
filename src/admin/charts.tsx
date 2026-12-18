import { useId, useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import type { Point } from './stats';

/** Round steps, at most five of them, reaching just past the largest value. */
export const scale = (max: number) => {
  const unit = 10 ** Math.floor(Math.log10(Math.max(1, max / 5))), step = [1, 2, 2.5, 5, 10].map(n => n * unit).find(n => n * 5 >= max && Number.isInteger(n)) ?? 1, parts = Math.max(1, Math.ceil(max / step));
  return { parts, ceiling: step * parts };
};

// Each segment stays inside the range of its two endpoints, including zero days.
export function curve(points: [number,number][]) {
  return points.map(([x,y],i) => {
    if (!i) return 'M' + x + ' ' + y;
    const [px,py] = points[i-1], mid = (x+px)/2;
    return 'C' + [mid,py,mid,y,x,y].join(' ');
  }).join('');
}

/** One measure over time, as a line or as columns. The same figures are always available as a table underneath. */
export function TimeChart({ title, points, format, tick = format, kind = 'line', compare = false }: { title: string; compare?:boolean; points: (Point & { previous?:number })[]; format: (value: number) => string; tick?: (value: number) => string; kind?: 'line' | 'columns' }) {
  const id = useId();
  const box = useRef<HTMLDivElement>(null), [width, setWidth] = useState(0), [active, setActive] = useState<number | null>(null);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(Math.floor(entry.contentRect.width)));
    observer.observe(box.current!);
    return () => observer.disconnect();
  }, []);
  const H = 222, left = 51, right = 16, top = 12, bottom = 28, inner = Math.max(1, width - left - right), plot = H - top - bottom;
  const { ceiling, parts } = scale(Math.max(0, ...points.map(p => Math.max(p.value,compare ? p.previous || 0 : 0)))), slot = inner / points.length;
  const x = (i: number) => kind === 'columns' ? left + slot * (i + .5) : left + (points.length < 2 ? inner / 2 : inner * i / (points.length - 1)), y = (value: number) => top + plot * (1 - value / ceiling);
  const every = Math.max(1, Math.ceil(points.length / Math.max(1, Math.floor(inner / 84)))), bar = Math.max(2, Math.min(24, slot - 2));
  const here = active === null ? null : points[Math.min(active, points.length - 1)], at = Math.min(active ?? 0, points.length - 1);
  const find = (event: PointerEvent<SVGSVGElement>) => { const px = event.clientX - event.currentTarget.getBoundingClientRect().left - left; setActive(Math.max(0, Math.min(points.length - 1, kind === 'columns' ? Math.floor(px / slot) : Math.round(px / inner * (points.length - 1))))); };
  const keys = (event: KeyboardEvent) => { const step = ({ ArrowLeft: -1, ArrowRight: 1 } as Record<string, number>)[event.key]; if (!step) return; event.preventDefault(); setActive(Math.max(0, Math.min(points.length - 1, (active ?? (step > 0 ? -1 : points.length)) + step))); };
  const line = curve(points.map((p,i)=>[x(i),y(p.value)]));
  const prior = curve(points.map((p,i)=>[x(i),y(p.previous || 0)]));
  const column = (value: number, i: number) => { const height = H - bottom - y(value), r = Math.min(4, bar / 2, height), l = x(i) - bar / 2; return `M${l} ${H - bottom}V${y(value) + r}q0 ${-r} ${r} ${-r}h${bar - r * 2}q${r} 0 ${r} ${r}V${H - bottom}z`; };
  return <div className="adm-chart">
    <div ref={box} className="adm-plot" tabIndex={0} role="group" aria-label={title + '. Use the left and right arrow keys to read each value.'} onKeyDown={keys} onBlur={() => setActive(null)}>
      {width > 0 && <svg width={width} height={H} aria-hidden="true" onPointerMove={find} onPointerDown={find} onPointerLeave={() => setActive(null)}>
        <defs><linearGradient id={id} x2="0%" y2="100%"><stop stopColor="var(--accent,var(--blue))" stopOpacity=".37"/><stop offset="100%" stopColor="var(--accent,var(--blue))" stopOpacity="0"/></linearGradient></defs>
        {Array.from({ length: parts + 1 }, (_, i) => ceiling * i / parts).map(value => <g key={value}><line x1={left} x2={width - right} y1={y(value)} y2={y(value)} className={value ? 'adm-grid' : 'adm-axis'} /><text x={left - 8} y={y(value) + 4} textAnchor="end">{tick(value)}</text></g>)}
        {points.map((p, i) => (points.length - 1 - i) % every === 0 && <text key={p.key} x={x(i)} y={H - 8} textAnchor={i === points.length - 1 && i ? 'end' : i === 0 && points.length > 1 ? 'start' : 'middle'}>{p.label.split(' to ')[0]}</text>)}
        {here && kind === 'line' && <line x1={x(at)} x2={x(at)} y1={top} y2={H - bottom} className="adm-cross" />}
        {kind === 'columns' ? points.map((p, i) => p.value > 0 && <path key={p.key} d={column(p.value, i)} className="adm-col" data-on={i === active || undefined} />)
          : <><path d={line + `L${x(points.length - 1)} ${H - bottom}L${x(0)} ${H - bottom}Z`} className="adm-area" style={{fill:'url(#'+id+')',opacity:1}} /><path d={line} className="adm-line" pathLength={1} />
            <circle cx={x(here ? at : points.length - 1)} cy={y(points[here ? at : points.length - 1]?.value ?? 0)} r={4.5} className="adm-dot" /></>}
        {compare && <path d={prior} className="bb-prior"/>}
      </svg>}
      {here && <p className="adm-tip" role="status" style={{ left: Math.max(64, Math.min(width - 64, x(at))), top: Math.max(0, y(here.value) - 58) }}><strong>{format(here.value)}</strong><span>{here.label}</span>{compare && <span>Prior {format(here.previous||0)}</span>}</p>}
    </div>
    <details className="adm-twin"><summary>Show as table</summary><div><table><thead><tr><th scope="col">Period</th><th scope="col" className="num">{title}</th>{compare && <th className="num">Prior</th>}</tr></thead><tbody>{points.map(p => <tr key={p.key}><td>{p.label}</td><td className="num">{format(p.value)}</td>{compare && <td className="num">{format(p.previous||0)}</td>}</tr>)}</tbody></table></div></details>
  </div>;
}

export interface Bar { key: string; label: string; value: number; shown: string; note?: string; image?: React.ReactNode }
/** Ranked amounts. Each row carries its own figure, so nothing has to be hovered to be read. */
export function Bars({ rows, empty }: { rows: Bar[]; empty: string }) {
  const top = Math.max(1, ...rows.map(row => row.value));
  if (!rows.length) return <p className="adm-empty">{empty}</p>;
  return <ul className="adm-bars">{rows.map(row => <li key={row.key} data-image={Boolean(row.image) || undefined}>
    {row.image}<span className="adm-bar-name">{row.label}</span><span className="adm-bar-value"><b>{row.shown}</b>{row.note && <small>{row.note}</small>}</span>
    <i aria-hidden="true"><i style={{ width: Math.max(1.5, row.value / top * 100) + '%' }} /></i>
  </li>)}</ul>;
}
