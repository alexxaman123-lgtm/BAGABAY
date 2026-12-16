import { useState, type CSSProperties } from 'react';
import { dimensions } from '../catalog/canvasOptions';
import { sizeChoices } from '../catalog/homeSelection';
import type { Product } from '../types/commerce';
import { productPath } from '../utils/seo';
import { plainClick } from './GalleryWall';
import { printedSize, ROOM } from './flight';
import { WallCanvas } from './WallCanvas';
import { useLit } from './useLit';

/** The hero's room again, with one artwork shown at each size it is sold in. */
export function RoomPreview({ products, onOpen }: { products: Product[]; onOpen: (product: Product) => void }) {
  const ref = useLit<HTMLElement>();
  const product = products.find(p => p.slug === 'pichwai-kamdhenu-cow-lotus-canvas') ?? products[0];
  const choices = product ? sizeChoices(product) : [];
  const [chosen, setChosen] = useState<string>();
  if (!product || !choices.length) return null;
  const size = choices.find(c => c.size === chosen)?.size ?? choices[choices.length - 1].size;
  const dimension = dimensions(size, product.canvasFamily), [w, h] = dimension.cm.split(' × ').map(parseFloat);
  const { width } = printedSize(product.canvasFamily === 'landscape' ? 1.5 : product.canvasFamily === 'square' ? 1 : .715, w, h);
  return <section className="home-room" id="on-your-wall" ref={ref} aria-labelledby="room-heading">
    <div className="home-room-window"><div className="home-room-scene">
      <img className="home-room-wall" src="/assets/intro/wall-centered.webp" alt="" loading="lazy" decoding="async" />
      <a className="home-room-art" href={productPath(product)} aria-label={`${product.title} at ${dimension.inches}, above a wooden console table`}
        style={{ '--art-width': `${(width / ROOM.width * 100).toFixed(2)}%` } as CSSProperties}
        onClick={event => { if (plainClick(event)) { event.preventDefault(); onOpen(product); } }}>
        <WallCanvas src={product.imageUrl} family={product.canvasFamily} />
      </a>
    </div></div>
    <div className="home-room-copy">
      <h2 id="room-heading">Find the right size</h2>
      <p>{product.title.replace(/ Canvas$/, '')}, above a console table.</p>
      <div className="room-sizes" role="group" aria-label="Preview size">
        {choices.map(choice => <button key={choice.size} type="button" aria-pressed={choice.size === size} onClick={() => setChosen(choice.size)}>{choice.label}</button>)}
      </div>
      <small>Approximate scale, based on a 140 cm wide table.</small>
    </div>
  </section>;
}
