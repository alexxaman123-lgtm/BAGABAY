import { useEffect, useRef, useState, type CSSProperties, type PointerEvent, type RefObject } from 'react';
import { ChevronsLeftRight, Heart, Pencil, ScanLine } from 'lucide-react';
import { artworkAlt, displayName } from '../catalog/editorial';
import { ArtworkImage } from '../components/ArtworkImage';
import { LiquidHeart } from '../components/motion/LiquidHeart';
import { roomImage, slidesFor, type Room } from '../gallery/rooms';
import type { Product } from '../types/commerce';
import { validateSafeImageUrl } from '../utils/sanitize';
import { PrintEffects } from './PrintEffects';
import type { Desk } from './types';
import { Empty, Finder, Tabs, Thumb } from './ui';
import './studio.css';

type View = 'room' | 'layers' | 'dither' | 'ascii';
const views = [
  { id: 'room', label: 'Room' }, { id: 'layers', label: 'Layers' },
  { id: 'dither', label: 'Dither' }, { id: 'ascii', label: 'ASCII' },
] satisfies { id: View; label: string }[];
const rooms = slidesFor('God Artworks').filter((slide): slide is Room => slide.kind === 'room');
const clamp = (n: number) => Math.max(0, Math.min(1, n));
const ratio = (product: Product) => product.canvasFamily === 'square' ? 1 : product.canvasFamily === 'landscape' ? 1.5 : 2 / 3;

function follow(event: PointerEvent<HTMLDivElement>) {
  if (event.pointerType !== 'mouse' || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const el = event.currentTarget, box = el.getBoundingClientRect();
  el.style.setProperty('--look-x', String(clamp((event.clientX - box.left) / box.width) * 2 - 1));
  el.style.setProperty('--look-y', String(clamp((event.clientY - box.top) / box.height) * 2 - 1));
}
function centre({ currentTarget }: PointerEvent<HTMLDivElement>) {
  currentTarget.style.removeProperty('--look-x');
  currentTarget.style.removeProperty('--look-y');
}

function RoomPreview({ product }: { product: Product }) {
  const [room, chooseRoom] = useState(rooms[0]), [split, setSplit] = useState(30);
  const photo = roomImage(room.id, 'webp');
  // Scale the preview against the measured wall and furniture line, using the large canvas format.
  const height = product.canvasFamily === 'landscape' ? 60.96 : 91.44;
  const high = room.width / room.ratio;
  const placement: CSSProperties = {
    width: height * ratio(product) / room.width * 100 + '%', height: height / high * 100 + '%',
    left: room.x * 100 + '%', bottom: (1 - room.base + room.gap / high) * 100 + '%',
  };
  const scene = { '--photo': room.ratio, '--depth': room.base * 100 + '%', '--split': split + '%' } as CSSProperties;
  return <>
    <div className="studio-stage studio-room" style={scene} onPointerMove={follow} onPointerLeave={centre}>
      <div key={room.id} className="room-view">
        <div className="room-plane">
          <img src={photo} alt={room.alt} draggable={false} />
          {/* A three-plane depth map. Keep the wall fixed behind the print while furniture passes in front. */}
          <img className="room-near" src={photo} alt="" draggable={false} />
        </div>
        <div className="room-reveal">
          <div className="room-plane">
            <div className="room-print" key={product.id} style={placement}>
              <ArtworkImage src={product.imageUrl} alt={artworkAlt(product)} loading="eager" className="studio-print" />
            </div>
          </div>
        </div>
      </div>
      <span className="room-tag">Before</span><span className="room-tag room-after">After</span>
      <div className="room-rule" aria-hidden="true"><ChevronsLeftRight size={21}/></div>
      <input type="range" min={0} max={100} value={split} aria-label="Before and after" aria-valuetext={split + '% bare wall'}
        onChange={event => setSplit(Number(event.target.value))} />
    </div>
    <div className="room-strip" role="group" aria-label="Choose a room">
      {rooms.map(item => <button key={item.id} type="button" aria-pressed={room.id === item.id} aria-label={item.label}
        onClick={() => chooseRoom(item)}>
        <img src={roomImage(item.id, 'webp')} alt="" draggable={false} />
        <span>{item.label}</span>
      </button>)}
    </div>
  </>;
}

/** The page drives the exploded view without intercepting wheel or swipe events. The slider works independently. */
function Layers({ product, track }: { product: Product; track: RefObject<HTMLDivElement | null> }) {
  const [amount, setAmount] = useState(0);
  useEffect(() => {
    const el = track.current!, reduced = matchMedia('(prefers-reduced-motion: reduce)');
    let frame = 0;
    const update = () => {
      frame = 0;
      if (reduced.matches) return;
      // Tall desktop windows may run out of page before the sticky track ends.
      const offset = 82 - el.getBoundingClientRect().top;
      const remaining = document.documentElement.scrollHeight - innerHeight - window.scrollY;
      const travel = Math.min(el.offsetHeight - el.firstElementChild!.clientHeight, Math.round(offset + remaining));
      if (travel > 0) setAmount(Math.round(100 * clamp(offset / travel)));
    };
    const scroll = () => { if (!frame) frame = requestAnimationFrame(update); };
    window.addEventListener('scroll', scroll, { passive: true });
    return () => { cancelAnimationFrame(frame); window.removeEventListener('scroll', scroll); };
  }, [track]);
  const spread = amount / 100;
  return <>
    <div className="studio-stage studio-layers" onPointerMove={follow} onPointerLeave={centre}
      role="img" aria-label={'Exploded view of ' + displayName(product) + ', from pine stretcher to printed canvas and gold frame'}>
      <div className="layer-rig" style={{ '--spread': spread, '--aspect': ratio(product) } as CSSProperties}>
        <div className="layer-wood"><i/><i/><i/><i/></div>
        <div className="layer-art"><ArtworkImage src={product.imageUrl} alt="" loading="eager" className="studio-print"/></div>
        <div className="layer-gold"><i/><i/><i/><i/></div>
      </div>
      <div className="layer-key" aria-hidden="true"><span>Pine</span><span>Canvas</span><span>Frame</span></div>
    </div>
    <div className="studio-controls">
      <label htmlFor="studio-spread"><span className="scroll-hint">Scroll or drag to separate layers</span><span className="drag-hint">Drag to separate layers</span></label>
      <input id="studio-spread" type="range" aria-label="Layer separation" value={amount} onChange={event => setAmount(Number(event.target.value))} />
      <output htmlFor="studio-spread">{amount}%</output>
    </div>
  </>;
}

interface StudioProps {
  desk: Desk;
  start: string;
  shortlist: string[];
  onShortlist: (ids: string[]) => void;
}

export function ArtStudio({ desk, start, shortlist, onShortlist }: StudioProps) {
  const [mode, changeMode] = useState<View>('room'), [selection, select] = useState(start);
  const [query, search] = useState(''), [pinned, filter] = useState(false);
  const track = useRef<HTMLDivElement>(null);
  const works = desk.data.products.filter(p => p.status !== 'archived' && validateSafeImageUrl(p.imageUrl) && !/^(slot|svg):/.test(p.imageUrl));
  const product = works.find(p => p.id === selection) ?? works[0];
  if (!product) return <Empty>Add a product with an artwork image to open the studio.</Empty>;
  const saved = shortlist.includes(product.id);
  const visible = works.filter(p => (!pinned || shortlist.includes(p.id)) &&
    [p.title, displayName(p), p.category, p.zodiacSign].some(text => text?.toLowerCase().includes(query.toLowerCase().trim())));
  const choose = (id: string) => {
    select(id);
    if (track.current && track.current.getBoundingClientRect().top < -80 && matchMedia('(max-width: 960px)').matches) {
      track.current.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
    }
  };
  return <div className="bb-studio">
    <div ref={track} className="studio-track" data-layers={mode === 'layers' || undefined}>
      <section className="studio-bench" aria-label="Artwork preview">
        <div className="studio-toolbar">
          <Tabs value={mode} label="Studio view" onChange={changeMode} options={views}/>
          <div className="studio-actions">
            <button type="button" className="adm-icon" aria-label={saved ? 'Remove from shortlist' : 'Add to shortlist'} aria-pressed={saved}
              onClick={() => onShortlist(saved ? shortlist.filter(id => id !== product.id) : [...shortlist, product.id])}>
              <LiquidHeart saved={saved} size={18}/>
            </button>
            <button type="button" className="adm-icon" aria-label="Edit artwork" onClick={() => desk.editProduct(product)}><Pencil size={17}/></button>
          </div>
        </div>
        {mode === 'room' ? <RoomPreview product={product} /> : mode === 'layers' ? <Layers product={product} track={track} />
          : <PrintEffects key={mode + product.id} product={product} mode={mode} />}
        <div className="studio-caption"><ScanLine size={16}/><span>{displayName(product)}</span><small>Preview only</small></div>
      </section>
    </div>
    <aside className="studio-catalog adm-card" aria-label="Artwork picker">
      <header><h2>Artworks</h2><button className="adm-link" type="button" aria-pressed={pinned} onClick={() => filter(!pinned)}>
        <Heart size={14} fill={pinned ? 'currentColor' : 'none'}/> Shortlist ({works.filter(p => shortlist.includes(p.id)).length})
      </button></header>
      <Finder label="Find an artwork" value={query} onChange={search} />
      <div className="studio-list">
        {visible.map(p => <button type="button" key={p.id} aria-pressed={product.id === p.id} onClick={() => choose(p.id)}>
          <Thumb size={48} src={p.imageUrl}/><span>{displayName(p)}<small>{p.status === 'draft' ? 'Draft' : p.category}</small></span>
          {shortlist.includes(p.id) && <Heart size={13} fill="currentColor" aria-hidden="true"/>}
        </button>)}
        {!visible.length && <Empty>{pinned && !query ? 'Use the heart to shortlist an artwork for this session.' : 'No matching artworks.'}</Empty>}
      </div>
      <small>Shortlisted until you leave the CRM or reload.</small>
    </aside>
  </div>;
}
