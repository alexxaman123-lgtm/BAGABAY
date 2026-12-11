import type { Product } from '../types/commerce';

const fronts: Record<string, [number, number]> = {
  'mahadev-dhyana-stretched-canvas': [689, 933],
  'seven-white-horses-golden-sunset-canvas': [958, 662],
  'shri-siddhivinayak-floral-canvas': [694, 941],
  'shri-krishna-makhan-lotus-canvas': [689, 933],
  'sacred-kashi-ghats-sunrise-canvas': [963, 666],
  'serene-marble-buddha-mandala-canvas': [689, 933],
};

/** A homepage-only asset; catalog and product-page media remain independent. */
export function bestsellerArtwork(product: Product) {
  const dimensions = fronts[product.slug];
  // A newly curated/custom artwork keeps its live image until it has a front asset.
  if (!dimensions || product.imageUrl !== `/assets/designs/${product.slug}.webp`) return { src: product.imageUrl, width: undefined, height: undefined };
  return { src: `/assets/home-bestsellers/${product.slug}.svg`, width: dimensions[0], height: dimensions[1] };
}
