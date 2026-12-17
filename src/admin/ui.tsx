import { useEffect, useRef, type ReactNode } from 'react';
import { Search, X } from 'lucide-react';
import type { Order, OrderStatus } from '../types/commerce';
import { ArtworkImage } from '../components/ArtworkImage';

export const STATUS: Record<OrderStatus, string> = { pending: 'Pending', synced_to_qikink: 'Sent to print', in_production: 'In production', shipped: 'Shipped', delivered: 'Delivered', cancelled: 'Cancelled' };
export const STATUSES = Object.keys(STATUS) as OrderStatus[];
export const Chip = ({ tone, children }: { tone: string; children: ReactNode }) => <span className="adm-chip" data-tone={tone}><i aria-hidden="true" />{children}</span>;
export const StatusChip = ({ status }: { status: OrderStatus }) => <Chip tone={status}>{STATUS[status]}</Chip>;
export const PaymentChip = ({ order }: { order: Order }) => order.isTest ? <Chip tone="cancelled">Test order</Chip> : order.paymentStatus === 'paid' ? <Chip tone="delivered">Paid</Chip> : <Chip tone="pending">{order.gateway === 'COD' ? 'Cash on delivery' : 'Not paid'}</Chip>;

const INDIA = { timeZone: 'Asia/Kolkata' } as const;
const read = (iso: string, options: Intl.DateTimeFormatOptions) => { const date = new Date(iso); return Number.isNaN(+date) ? iso : date.toLocaleString('en-IN', { ...options, ...INDIA }); };
export const day = (iso: string) => read(iso, { day: 'numeric', month: 'short', year: 'numeric' });
export const moment = (iso: string) => read(iso, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
export const buyer = (order: Order) => (order.shippingAddress.firstName + ' ' + order.shippingAddress.lastName).trim();
export const plural = (count: number, one: string, many = one + 's') => count.toLocaleString('en-IN') + ' ' + (count === 1 ? one : many);
/** Old records mention a test system by its former name. */
export const tidy = (text: string) => text.replace(/Qikink Sandbox/gi, 'Legacy test fulfillment').replace(/sandbox/gi, 'test environment');
export const shortInr = (value: number) => value >= 1e7 ? '₹' + +(value / 1e7).toFixed(1) + 'Cr' : value >= 1e5 ? '₹' + +(value / 1e5).toFixed(1) + 'L' : value >= 1e3 ? '₹' + +(value / 1e3).toFixed(1) + 'K' : '₹' + Math.round(value);

export function Thumb({ src, size = 44 }: { src: string; size?: number }) {
  return <span className="adm-thumb" style={{ width: size, height: size }}><ArtworkImage src={src} alt="" className="adm-thumb-img" /></span>;
}
export function Card({ title, aside, children, flush }: { title?: string; aside?: ReactNode; children: ReactNode; flush?: boolean }) {
  return <section className="adm-card" data-flush={flush || undefined}>{title && <header><h2>{title}</h2>{aside}</header>}{children}</section>;
}
export function Finder({ value, onChange, label }: { value: string; onChange: (value: string) => void; label: string }) {
  return <label className="adm-find"><Search size={16} aria-hidden="true" /><input type="search" value={value} onChange={event => onChange(event.target.value)} placeholder={label} aria-label={label} /></label>;
}
export function Tabs<T extends string>({ value, onChange, options, label }: { value: T; onChange: (value: T) => void; options: { id: T; label: string; count?: number }[]; label: string }) {
  return <div className="adm-tabs" role="group" aria-label={label}>{options.map(option => <button key={option.id} type="button" aria-pressed={option.id === value} onClick={() => onChange(option.id)}>{option.label}{option.count !== undefined && <span>{option.count}</span>}</button>)}</div>;
}
export const Empty = ({ children }: { children: ReactNode }) => <p className="adm-empty">{children}</p>;
export const Facts = ({ rows }: { rows: [string, ReactNode][] }) => <dl className="adm-facts">{rows.map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl>;

/** A panel or a small question over the page. The browser's own dialog keeps focus inside it and closes it with Escape. */
export function Sheet({ title, onClose, children, kind = 'side', busy }: { title: ReactNode; onClose: () => void; children: ReactNode; kind?: 'side' | 'ask' | 'form'; busy?: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null), heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { const element = dialog.current!; if (!element.open) element.showModal(); heading.current?.focus(); return () => element.close(); }, []);
  return <dialog ref={dialog} className={'adm-sheet adm-sheet-' + kind} aria-labelledby="adm-sheet-title" onCancel={event => { event.preventDefault(); if (!busy) onClose(); }}
    onPointerDown={event => { if (event.target === event.currentTarget && kind !== 'form' && !busy) onClose(); }}>
    <div className="adm-sheet-in"><header><h2 id="adm-sheet-title" ref={heading} tabIndex={-1}>{title}</h2><button type="button" className="adm-icon" aria-label="Close" onClick={onClose} disabled={busy}><X size={18} aria-hidden="true" /></button></header>{children}</div>
  </dialog>;
}
