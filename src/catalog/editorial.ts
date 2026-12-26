import type { Product } from '../types/commerce';
import { STORE_EDITORIAL } from './storeDesigns';

/**
 * How each catalogue design is presented: the short name on cards and pages, and the descriptive title, summary and
 * address used for search. Keyed by the catalogue slug, so product records, prices, SKUs and orders stay as they are.
 * A product without an entry here (a new one from the admin) falls back to its own title and slug.
 */
export interface Editorial {
  name: string;
  /** Last part of the public address. The catalogue slug keeps working and redirects here. */
  path: string;
  seoTitle: string;
  seoDescription: string;
  /** What the picture shows, for image alternatives. */
  alt: string;
  /** Traditional association, worded as belief. Only where the subject has one. */
  vastu?: string;
}

const EDITORIAL: Record<string, Editorial> = {
  'mahadev-dhyana-stretched-canvas': {
    name: 'Mahadev in Dhyana', path: 'mahadev-shiva-meditation-canvas-wall-art',
    seoTitle: 'Mahadev Shiva Meditation Canvas Wall Art | Baga Bay',
    seoDescription: 'Lord Shiva in meditation against molten gold, trident at his side. A gallery-wrapped Mahadev canvas, ready to hang, delivered across India.',
    alt: 'Lord Shiva seated in meditation with his trident, against a gold and blue-grey painted ground',
    vastu: 'In Vastu tradition the north-east is often kept for prayer and meditation, and many homes place images of a meditating Shiva there.',
  },
  'seven-white-horses-golden-sunset-canvas': {
    name: 'Saptashva at Golden Dusk', path: 'seven-horses-golden-sunset-canvas-wall-art',
    seoTitle: 'Seven Horses Painting on Canvas, Golden Sunset | Baga Bay',
    seoDescription: 'Seven white horses running through water under a golden sun. A landscape canvas for the living room or office, ready to hang across India.',
    alt: 'Seven white horses galloping through shallow water in front of a large golden setting sun',
    vastu: 'Seven running horses are linked with progress and steady energy in popular Vastu practice. Many practitioners favour a south wall; others prefer north or east. Most agree the horses should run into the room.',
  },
  'shri-siddhivinayak-floral-canvas': {
    name: 'Shri Ganesh Anugraha', path: 'ganesha-siddhivinayak-canvas-wall-art',
    seoTitle: 'Ganesha Canvas Painting, Siddhivinayak in Flowers | Baga Bay',
    seoDescription: 'Shri Siddhivinayak seated among peonies on a warm orange ground. A Ganesha canvas painting for the home, gallery-wrapped and ready to hang.',
    alt: 'Lord Ganesha in a gold crown, seated among pink and white peonies on an orange background',
    vastu: 'Ganesha is honoured as the remover of obstacles and is traditionally placed near an entrance or in a prayer corner, facing into the home.',
  },
  'shri-krishna-makhan-lotus-canvas': {
    name: 'Krishna\'s Makhan Reverie', path: 'krishna-makhan-lotus-canvas-wall-art',
    seoTitle: 'Krishna Canvas Painting with Makhan and Lotus | Baga Bay',
    seoDescription: 'A dreaming Krishna with bowls of makhan and pink lotus below. A Krishna canvas painting in violet and gold, ready to hang, delivered across India.',
    alt: 'Krishna resting his head on his hand beside bowls of butter, with pink lotus flowers in the foreground',
  },
  'sacred-kashi-ghats-sunrise-canvas': {
    name: 'Eternal Ghats of Kashi', path: 'kashi-varanasi-canvas-wall-art',
    seoTitle: 'Kashi Varanasi Canvas Wall Art for Home | Baga Bay',
    seoDescription: 'The ghats of Varanasi at sunrise, boats resting on the Ganga. A landscape Kashi canvas for living and dining rooms, ready to hang across India.',
    alt: 'The stepped ghats and temple spires of Varanasi at sunrise, with wooden boats on the Ganga',
  },
  'serene-marble-buddha-mandala-canvas': {
    name: 'Buddha in Golden Stillness', path: 'buddha-mandala-canvas-wall-art',
    seoTitle: 'Buddha Canvas Painting with Mandala | Baga Bay',
    seoDescription: 'A marble Buddha with closed eyes before a gold mandala. A calm Buddha canvas painting for bedrooms and meditation corners, ready to hang.',
    alt: 'A white marble Buddha face with closed eyes and gold details, in front of a gold and teal mandala',
  },
  'surya-dev-madhubani-chariot-canvas': {
    name: 'Surya Prabha', path: 'surya-dev-madhubani-canvas-wall-art',
    seoTitle: 'Surya Dev Madhubani Canvas Wall Art | Baga Bay',
    seoDescription: 'Surya riding his seven-horse chariot, drawn in Madhubani style. A folk art canvas print for living rooms and entrances, ready to hang.',
    alt: 'The sun god Surya on a chariot drawn by seven white horses, on a green ground with sunbursts, in Madhubani folk style',
    vastu: 'Surya is associated with the east, where the sun rises, and an east wall is the traditional choice for his image.',
  },
  'seven-galloping-horses-crimson-sun-canvas': {
    name: 'Saptashva Under Crimson Sun', path: 'seven-horses-crimson-sun-canvas-wall-art',
    seoTitle: 'Seven Running Horses Canvas, Crimson Sun | Baga Bay',
    seoDescription: 'Seven white horses at full gallop in a deep crimson sky. A bold landscape canvas for a sofa wall or study, gallery-wrapped and ready to hang.',
    alt: 'Seven white horses galloping across a deep red sky beneath an orange sun',
    vastu: 'Seven running horses are linked with progress in popular Vastu practice. Advice on direction varies: south is named most often, with north and east close behind.',
  },
  'seven-horses-ocean-dawn-canvas': {
    name: 'Saptashva at Ocean Dawn', path: 'seven-horses-ocean-dawn-canvas-wall-art',
    seoTitle: 'Seven Horses Canvas Wall Art, Ocean Dawn | Baga Bay',
    seoDescription: 'Seven horses running along the surf at first light. A calmer seven horses canvas in dawn colours, ready to hang, delivered across India.',
    alt: 'Seven white horses running through blue surf at dawn',
    vastu: 'Seven running horses are linked with progress in popular Vastu practice. Most guidance agrees on one thing: let them run into the room, not towards a door.',
  },
  'gaja-lakshmi-royal-abundance-canvas': {
    name: 'Gaja Lakshmi Abhishekam', path: 'gaja-lakshmi-elephants-canvas-wall-art',
    seoTitle: 'Gaja Lakshmi Canvas Painting with Elephants | Baga Bay',
    seoDescription: 'Goddess Lakshmi on a lotus, flanked by two white elephants pouring water. A square Gaja Lakshmi canvas in soft watercolour, ready to hang.',
    alt: 'Goddess Lakshmi standing on a pink lotus between two white elephants pouring water',
    vastu: 'Lakshmi is traditionally placed in the north or north-east, in a prayer space or a clean, well-lit part of the home.',
  },
  'maa-saraswati-veena-swan-canvas': {
    name: 'Saraswati\'s Sacred Veena', path: 'saraswati-veena-canvas-wall-art',
    seoTitle: 'Saraswati Canvas Painting with Veena and Swan | Baga Bay',
    seoDescription: 'Maa Saraswati with her veena and swan, in quiet tones for a study, music room or library. Gallery-wrapped canvas, ready to hang across India.',
    alt: 'Goddess Saraswati playing the veena with a swan beside her',
    vastu: 'As the goddess of learning, Saraswati is traditionally placed in a study or prayer corner, often on an east or north-east wall.',
  },
  'sacred-lotus-river-yantra-rays-canvas': {
    name: 'Lotus Tirtha at Dawn', path: 'lotus-river-yantra-canvas-wall-art',
    seoTitle: 'Lotus River Yantra Canvas Wall Art | Baga Bay',
    seoDescription: 'A single white lotus on a still river, sun breaking through old trees. A landscape spiritual canvas for bedrooms and yoga rooms, ready to hang.',
    alt: 'A white lotus floating on a quiet river at sunrise, with rays of light through old trees and small temples on the bank',
  },
  'neem-karoli-baba-kainchi-dham-canvas': {
    name: 'Maharaj-ji at Kainchi Dham', path: 'neem-karoli-baba-canvas-wall-art',
    seoTitle: 'Neem Karoli Baba Canvas Wall Art | Baga Bay',
    seoDescription: 'Neem Karoli Baba with the hills of Kainchi Dham. A square devotional canvas for a prayer room or study, gallery-wrapped and ready to hang.',
    alt: 'Neem Karoli Baba smiling in a red and blue checked shawl, with the temple and forested hills of Kainchi Dham behind',
  },
  'pichwai-kamdhenu-cow-lotus-canvas': {
    name: 'Kamdhenu Vatsalya', path: 'pichwai-kamdhenu-cow-canvas-wall-art',
    seoTitle: 'Pichwai Cow Canvas Wall Art, Kamdhenu | Baga Bay',
    seoDescription: 'A white cow and calf among lotuses on deep pink, after the Pichwai tradition. A square canvas print for dining and living rooms, ready to hang.',
    alt: 'A decorated white cow nursing her calf among lotus flowers on a deep pink Pichwai-style ground',
    vastu: 'The cow and calf are a traditional sign of nourishment and care, and are often placed in a dining room, kitchen or prayer space.',
  },
  'royal-folk-red-elephant-trees-canvas': {
    name: 'Gajraj in the Grove', path: 'indian-folk-elephant-canvas-wall-art',
    seoTitle: 'Indian Folk Elephant Canvas Wall Art | Baga Bay',
    seoDescription: 'A terracotta elephant between two flowering trees, in Indian folk style. A cheerful landscape canvas for hallways and family rooms, ready to hang.',
    alt: 'A red folk-style elephant with a decorated cloth walking between two flowering trees on a cream ground',
    vastu: 'Elephants are a long-standing sign of strength and good fortune in India and are often placed near an entrance.',
  },
  'madhubani-twin-peacocks-lotus-canvas': {
    name: 'Madhubani Mayur Yugal', path: 'madhubani-peacock-canvas-wall-art',
    seoTitle: 'Madhubani Peacock Painting on Canvas | Baga Bay',
    seoDescription: 'Two turquoise peacocks facing each other across a red lotus, in Madhubani style. A landscape canvas print for bedrooms and dining rooms.',
    alt: 'Two turquoise peacocks facing each other across a red lotus, in Madhubani folk style',
  },
  'kundalini-awakening-ink-meditation-canvas': {
    name: 'Kundalini Jagran', path: 'kundalini-meditation-canvas-wall-art',
    seoTitle: 'Kundalini Meditation Canvas Wall Art | Baga Bay',
    seoDescription: 'A seated figure and rising ink, almost entirely in black and off-white. A quiet meditation canvas for yoga rooms, studios and calm apartments.',
    alt: 'A seated meditating figure seen from behind, with black ink rising along the spine and over the head',
  },
  'dual-reflections-cubist-portrait-canvas': {
    name: 'Dvaita Reflections', path: 'cubist-portrait-canvas-wall-art',
    seoTitle: 'Cubist Portrait Canvas Wall Art, Dual Faces | Baga Bay',
    seoDescription: 'Two faces sharing one outline in ochre, cream, black and blue. A modern cubist canvas for studios, hallways and mid-century rooms.',
    alt: 'Two overlapping faces in cubist planes of ochre, cream, black and blue',
  },
  ...STORE_EDITORIAL,
};

type Named = Pick<Product, 'slug' | 'title'>;
export const editorial = (product: Pick<Product, 'slug'>): Editorial | undefined => Object.hasOwn(EDITORIAL, product.slug) ? EDITORIAL[product.slug] : undefined;
/** Titles the catalogue launched with. A product still carrying one shows its written name; any other title was set in admin and wins. */
const FIRST_TITLES = new Set(["Mahadev Dhyana Stretched Canvas","Seven White Horses Golden Sunset Canvas","Shri Siddhivinayak Floral Canvas","Shri Krishna Makhan & Lotus Canvas","Sacred Kashi Ghats Sunrise Canvas","Serene Marble Buddha Mandala Canvas","Surya Dev Madhubani Chariot Canvas","Seven Galloping Horses Crimson Sun Canvas","Seven Horses Ocean Dawn Canvas","Gaja Lakshmi Royal Abundance Canvas","Maa Saraswati Veena & Swan Canvas","Sacred Lotus River & Yantra Rays Canvas","Neem Karoli Baba Kainchi Dham Canvas","Pichwai Kamdhenu Cow & Lotus Canvas","Royal Folk Red Elephant & Trees Canvas","Madhubani Twin Peacocks & Lotus Canvas","Kundalini Awakening Ink Meditation Canvas","Dual Reflections Cubist Portrait Canvas"]);
/** The name a visitor sees: the title set in admin, or for an unchanged launch product its written name. */
export const displayName = (product: Named): string => {
  const written = editorial(product)?.name;
  return written && (FIRST_TITLES.has(product.title) || product.title === written) ? written : product.title.replace(/ (Stretched )?Canvas$/, '');
};
export const artworkAlt = (product: Named): string => editorial(product)?.alt ?? product.title;
export const publicSlug = (product: Pick<Product, 'slug'>): string => editorial(product)?.path ?? product.slug;
/** Finds a product by its public address or by its catalogue slug, so links made before the change still open. */
export const findBySlug = <T extends Pick<Product, 'slug'>>(products: T[], slug: string | undefined): T | undefined => slug ? products.find(p => publicSlug(p) === slug) ?? products.find(p => p.slug === slug) : undefined;

/** Card-sized copy of a catalogue artwork. Uploaded artworks have only their original. */
export const smallArtwork = (url: string): string => url.replace(/^\/assets\/designs\/([a-z0-9-]+\.webp)$/, '/assets/designs/sm/$1');
const SMALL = { portrait: 400, landscape: 560, square: 480 }, FULL = { portrait: 613, landscape: 886, square: 942 };
export function artworkSources(url: string, family: keyof typeof SMALL = 'portrait'): string | undefined {
  const small = smallArtwork(url);
  return small === url ? undefined : `${small} ${SMALL[family]}w, ${url} ${FULL[family]}w`;
}
