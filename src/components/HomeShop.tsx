import { useCallback, useState, type CSSProperties, type MouseEvent } from 'react';
import { ArrowRight, ShoppingBag } from 'lucide-react';
import type { PrintSizeKey, Product } from '../types/commerce';
import { dimensions } from '../catalog/canvasOptions';
import { finishLabel, finishOf, resolveVariant, sizeChoices, sizeOf, type SizeChoice } from '../catalog/homeSelection';
import { formatInr, getActiveDiscountTier } from '../utils/commerceRules';
import { productPath } from '../utils/seo';
import { BestsellerOval } from './BestsellerOval';
import './HomeShop.css';

interface HomeShopProps {
  products: Product[];
  onOpenProduct: (product: Product) => void;
  onAddToCart: (id: string, size: PrintSizeKey, quantity: number) => void;
  onViewAll: () => void;
}

const plainClick = (event: MouseEvent) => event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;

function SizeButtons({ choices, selected, finish, label, onChoose }: { choices: SizeChoice[]; selected: string; finish: string; label: string; onChoose: (size: string) => void }) {
  return <div className="shop-sizes" role="group" aria-label={label}>
    {choices.map(choice => {
      const price = (choice.variants.find(v => finishOf(v) === finish) ?? choice.variants[0]).priceInr;
      return <button key={choice.size} type="button" data-size={choice.size} aria-pressed={choice.size === selected} onClick={() => onChoose(choice.size)}>
        <strong>{choice.label}</strong><span>{formatInr(price)}</span>
      </button>;
    })}
  </div>;
}

// The console in the room photograph spans 37.7% of its width. Treated as 140 cm wide, this is the width of 1 cm.
const CM = 37.7 / 140;

/** Bestsellers, the purchase panel and the room preview share one selected artwork and one real variant. */
export function HomeShop({ products, onOpenProduct, onAddToCart, onViewAll }: HomeShopProps) {
  const featured = products.slice(0, 6);
  const [index, setIndex] = useState(0);
  const [auto, setAuto] = useState(true);
  const [size, setSize] = useState<string>();
  const [finish, setFinish] = useState<string>();
  const takeOver = useCallback(() => setAuto(false), []);

  const product = featured[index] ?? featured[0];
  if (!product) return null;

  const choices = sizeChoices(product);
  const variant = resolveVariant(product, size, finish);
  const currentSize = sizeOf(variant), currentFinish = finishOf(variant);
  const finishes = choices.find(choice => choice.size === currentSize)?.variants ?? [];
  const offer = getActiveDiscountTier(variant.priceInr);
  const dimension = dimensions(currentSize, product.canvasFamily);
  const [widthCm, heightCm] = dimension.cm.split(' × ').map(parseFloat);
  const chooseSize = (value: string) => { takeOver(); setSize(value); };

  return <>
    <section className="home-shop" id="bestsellers" aria-labelledby="bestsellers-heading">
      <div className="home-head">
        <h2 id="bestsellers-heading">Bestsellers</h2>
        <a href="/shop?c=bestsellers" onClick={event => { if (plainClick(event)) { event.preventDefault(); onViewAll(); } }}>View all <ArrowRight size={16} /></a>
      </div>
      <BestsellerOval products={featured} selectedIndex={index} auto={auto} onSelect={setIndex} onTakeOver={takeOver} onOpenProduct={onOpenProduct} />

      {/* Touching the panel stops automatic browsing, so the artwork cannot change under a tap. */}
      <div className="shop-panel" role="region" aria-label="Buy the selected canvas" onPointerEnter={takeOver} onPointerDown={takeOver} onFocusCapture={takeOver}>
        <div className="shop-name" aria-live={auto ? 'off' : 'polite'}>
          <h3>{product.title}</h3>
          <a href={productPath(product)} onClick={event => { if (plainClick(event)) { event.preventDefault(); onOpenProduct(product); } }}>View details</a>
        </div>
        <div className="shop-options">
          {choices.length > 0 && <>
            <p className="shop-label">Size</p>
            <SizeButtons choices={choices} selected={currentSize} finish={currentFinish} label="Canvas size" onChoose={chooseSize} />
          </>}
          {finishes.length > 1
            ? <label className="shop-finish"><span className="shop-label">Finish</span>
                <select value={currentFinish} onChange={event => { takeOver(); setFinish(event.target.value); }}>
                  {finishes.map(option => <option key={option.size} value={finishOf(option)}>{finishLabel(finishOf(option))} ({formatInr(option.priceInr)})</option>)}
                </select>
              </label>
            : <p className="shop-finish-single">{finishLabel(currentFinish)}, ready to hang</p>}
        </div>
        <div className="shop-buy">
          <p className="shop-price" aria-live={auto ? 'off' : 'polite'}><strong>{formatInr(variant.priceInr)}</strong><span>Delivery included</span></p>
          {offer && <p className="shop-offer">{formatInr(variant.priceInr - Math.round(variant.priceInr * offer.rate))} at checkout with automatic {Math.round(offer.rate * 100)}% off</p>}
          <button type="button" className="shop-add" disabled={!variant.inStock} onClick={() => onAddToCart(product.id, variant.size, 1)}>
            <ShoppingBag size={18} aria-hidden="true" />{variant.inStock ? 'Add to Cart' : 'Sold out'}
          </button>
        </div>
      </div>
    </section>

    <section className="home-room" id="on-your-wall" aria-labelledby="room-heading">
      <div className="home-room-window">
        <div className="home-room-scene">
          <img className="home-room-wall" src="/assets/intro/wall-centered.webp" alt="" loading="lazy" decoding="async" />
          <img className="home-room-art" data-finish={currentFinish} src={product.imageUrl} loading="lazy" decoding="async"
            alt={`${product.title}, ${dimension.inches}, above a wooden console table`}
            style={{ '--art-width': `${(widthCm * CM).toFixed(2)}%`, aspectRatio: `${widthCm} / ${heightCm}` } as CSSProperties} />
        </div>
      </div>
      <div className="home-room-copy">
        <h2 id="room-heading">See it on your wall</h2>
        <p>{product.title} at <span className="nowrap">{dimension.inches}</span>. Change the size to see how it fills the space.</p>
        <SizeButtons choices={choices} selected={currentSize} finish={currentFinish} label="Preview size" onChoose={chooseSize} />
        <small>Approximate scale, based on a 140 cm wide console table.</small>
      </div>
    </section>
  </>;
}
