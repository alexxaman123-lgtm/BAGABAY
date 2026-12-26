import { smallArtwork } from '../catalog/editorial';
import { collectionPath, publishedCollections, worksIn } from '../data/collections';
import type { Product } from '../types/commerce';
import './CollectionIndex.css';

/** Every collection at a glance at the head of the shop: one of its works, its name, and how many hang in it. */
export function CollectionIndex({ products }: { products: Product[] }) {
  const collections = publishedCollections(products);
  if (!collections.length) return null;
  return <nav className="col-index" aria-labelledby="col-index-heading">
    <h2 id="col-index-heading">Shop by collection</h2>
    <ul>
      {collections.map(collection => {
        const works = worksIn(collection, products), cover = works.find(work => work.slug === collection.cover) ?? works[0];
        return <li key={collection.slug}><a href={collectionPath(collection.slug)}>
          <img src={smallArtwork(cover.imageUrl)} alt="" width={120} height={120} loading="lazy" decoding="async" draggable={false} />
          <strong>{collection.name}</strong>
          <span>{works.length} canvases</span>
        </a></li>;
      })}
    </ul>
  </nav>;
}
