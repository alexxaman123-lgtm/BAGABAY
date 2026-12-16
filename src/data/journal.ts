/** The Baga Bay Journal: what the site needs to list and describe each article. The text itself is in journalArticles.ts. */
export interface Article {
  slug: string; title: string; seoTitle: string; description: string;
  cover: string; coverAlt: string;
  date: string; minutes: number;
  /** Catalogue slugs of artworks that suit the subject. */
  works: string[];
  collection: string;
  related: string[];
}
export const JOURNAL = {
  path: '/journal', name: 'The Baga Bay Journal', author: 'Baga Bay Studio',
  seoTitle: 'The Baga Bay Journal, Notes on Art and Home',
  description: 'Guides to choosing, placing and caring for canvas art, and the stories behind Pichwai, Nataraja, Surya’s horses and other Indian subjects.',
} as const;
export const articlePath = (slug: string) => '/journal/' + slug;
const cover = (name: string) => '/assets/journal/' + name + '.webp';
const DATE = '2026-12-17';

export const ARTICLES: Article[] = [
  { slug: 'how-to-choose-canvas-art-for-a-living-room', title: 'How to choose canvas art for a living room', seoTitle: 'How to Choose Canvas Art for a Living Room | Baga Bay',
    description: 'Start with the wall, not the picture. A practical order for choosing living room art: position, width, height, colour and subject.',
    cover: cover('living-room'), coverAlt: 'Golden Horses canvas above a pale sofa in a living room with a charcoal wall', date: DATE, minutes: 3,
    works: ['seven-white-horses-golden-sunset-canvas', 'sacred-kashi-ghats-sunrise-canvas', 'pichwai-kamdhenu-cow-lotus-canvas', 'sacred-lotus-river-yantra-rays-canvas'], collection: 'living-room-wall-art', related: ['choosing-the-right-canvas-size', 'traditional-indian-art-in-contemporary-homes', 'caring-for-canvas-paintings'] },
  { slug: 'choosing-the-right-canvas-size', title: 'Choosing the right canvas size', seoTitle: 'Canvas Size Guide for Indian Homes | Baga Bay',
    description: 'A canvas size guide with real measurements: which size suits a sofa, bed, console or hallway, how high to hang it, and a paper test to try first.',
    cover: cover('canvas-size'), coverAlt: 'Kashi canvas centred above a linen sofa in a bright living room', date: DATE, minutes: 2,
    works: ['sacred-kashi-ghats-sunrise-canvas', 'mahadev-dhyana-stretched-canvas', 'gaja-lakshmi-royal-abundance-canvas', 'serene-marble-buddha-mandala-canvas'], collection: 'living-room-wall-art', related: ['how-to-choose-canvas-art-for-a-living-room', 'caring-for-canvas-paintings', 'housewarming-gift-ideas-for-art-lovers'] },
  { slug: 'pichwai-art-history-and-meaning', title: 'Pichwai: the painted cloths of Nathdwara', seoTitle: 'Pichwai Art: History and Meaning of Nathdwara Cloths | Baga Bay',
    description: 'Pichwai paintings began as cloths hung behind Shrinathji. What they were for, how the seasons shaped them, and why cows and lotuses recur.',
    cover: cover('pichwai'), coverAlt: 'Kamdhenu canvas in deep pink above a fluted oak sideboard', date: DATE, minutes: 2,
    works: ['pichwai-kamdhenu-cow-lotus-canvas', 'madhubani-twin-peacocks-lotus-canvas', 'royal-folk-red-elephant-trees-canvas', 'shri-krishna-makhan-lotus-canvas'], collection: 'indian-folk-art', related: ['radha-krishna-paintings-meaning', 'traditional-indian-art-in-contemporary-homes', 'nataraja-symbolism-in-indian-art'] },
  { slug: 'seven-horses-painting-meaning-and-vastu', title: 'Seven horses: meaning and traditional Vastu placement', seoTitle: 'Seven Horses Painting: Meaning and Vastu Direction | Baga Bay',
    description: 'Where the seven horses come from, what they stand for, and an honest look at Vastu advice on direction, including where the sources disagree.',
    cover: cover('seven-horses'), coverAlt: 'Golden Horses canvas above a linen sofa', date: DATE, minutes: 2,
    works: ['seven-white-horses-golden-sunset-canvas', 'seven-galloping-horses-crimson-sun-canvas', 'seven-horses-ocean-dawn-canvas', 'surya-dev-madhubani-chariot-canvas'], collection: 'seven-horses-paintings', related: ['rising-sun-paintings-in-interior-design', 'how-to-choose-canvas-art-for-a-living-room', 'zodiac-wall-art-how-to-choose'] },
  { slug: 'rising-sun-paintings-in-interior-design', title: 'Rising sun paintings in interior design', seoTitle: 'Rising Sun Paintings in Interior Design | Baga Bay',
    description: 'How to use a rising sun painting well: which rooms it suits, what colours it needs around it, and the place of Surya in Indian tradition.',
    cover: cover('rising-sun'), coverAlt: 'Surya canvas in Madhubani style above an oak sideboard', date: DATE, minutes: 2,
    works: ['surya-dev-madhubani-chariot-canvas', 'seven-white-horses-golden-sunset-canvas', 'sacred-lotus-river-yantra-rays-canvas', 'seven-horses-ocean-dawn-canvas'], collection: 'vastu-paintings', related: ['seven-horses-painting-meaning-and-vastu', 'how-to-choose-canvas-art-for-a-living-room', 'traditional-indian-art-in-contemporary-homes'] },
  { slug: 'styling-spiritual-art-in-modern-indian-homes', title: 'Styling spiritual art in a modern Indian home', seoTitle: 'Styling Spiritual Art in Modern Indian Homes | Baga Bay',
    description: 'How to bring devotional art into a modern flat without turning it into decoration: placement, light, materials and what to leave out.',
    cover: cover('spiritual'), coverAlt: 'Serene Buddha canvas above a low oak console with a brass bowl and morning light', date: DATE, minutes: 2,
    works: ['serene-marble-buddha-mandala-canvas', 'mahadev-dhyana-stretched-canvas', 'shri-siddhivinayak-floral-canvas', 'maa-saraswati-veena-swan-canvas'], collection: 'spiritual-wall-art', related: ['nataraja-symbolism-in-indian-art', 'radha-krishna-paintings-meaning', 'choosing-the-right-canvas-size'] },
  { slug: 'radha-krishna-paintings-meaning', title: 'Radha Krishna paintings and their meaning', seoTitle: 'Radha Krishna Paintings: Meaning and Symbols | Baga Bay',
    description: 'How to read a Radha Krishna painting: the peacock feather, the flute, butter, cows and the monsoon, and what their love stands for in bhakti.',
    cover: cover('krishna'), coverAlt: 'Divine Krishna canvas on a dark wall beside a mustard armchair', date: DATE, minutes: 2,
    works: ['shri-krishna-makhan-lotus-canvas', 'pichwai-kamdhenu-cow-lotus-canvas', 'madhubani-twin-peacocks-lotus-canvas', 'gaja-lakshmi-royal-abundance-canvas'], collection: 'god-paintings', related: ['pichwai-art-history-and-meaning', 'styling-spiritual-art-in-modern-indian-homes', 'nataraja-symbolism-in-indian-art'] },
  { slug: 'nataraja-symbolism-in-indian-art', title: 'Nataraja: reading the dance of Shiva', seoTitle: 'Nataraja Symbolism in Indian Art Explained | Baga Bay',
    description: 'The drum, the flame, the raised foot and the ring of fire: what each part of the Nataraja means, according to the museums that hold the bronzes.',
    cover: cover('shiva'), coverAlt: 'Mahadev canvas under spotlights on a dark wall, above a low wooden bench', date: DATE, minutes: 2,
    works: ['mahadev-dhyana-stretched-canvas', 'kundalini-awakening-ink-meditation-canvas', 'shri-siddhivinayak-floral-canvas', 'sacred-kashi-ghats-sunrise-canvas'], collection: 'god-paintings', related: ['styling-spiritual-art-in-modern-indian-homes', 'radha-krishna-paintings-meaning', 'pichwai-art-history-and-meaning'] },
  { slug: 'housewarming-gift-ideas-for-art-lovers', title: 'Housewarming gift ideas for art lovers', seoTitle: 'Housewarming Gift Ideas for Art Lovers | Baga Bay',
    description: 'Giving art for a griha pravesh or new flat: how to choose for someone else’s taste, safe sizes and subjects, and what to write on the card.',
    cover: cover('housewarming'), coverAlt: 'Sacred Ganesha canvas above a wooden console with a brass bowl of flowers', date: DATE, minutes: 2,
    works: ['shri-siddhivinayak-floral-canvas', 'gaja-lakshmi-royal-abundance-canvas', 'madhubani-twin-peacocks-lotus-canvas', 'sacred-kashi-ghats-sunrise-canvas'], collection: 'housewarming-gifts', related: ['choosing-the-right-canvas-size', 'styling-spiritual-art-in-modern-indian-homes', 'caring-for-canvas-paintings'] },
  { slug: 'zodiac-wall-art-how-to-choose', title: 'Zodiac wall art: how to choose a piece you will keep', seoTitle: 'Zodiac Wall Art: How to Choose a Piece to Keep | Baga Bay',
    description: 'Sun sign, moon sign or neither? How to choose astrology-inspired wall art that still looks right when the trend has moved on.',
    cover: cover('zodiac'), coverAlt: 'Kundalini canvas in black and off-white in a minimal interior', date: DATE, minutes: 2,
    works: ['kundalini-awakening-ink-meditation-canvas', 'surya-dev-madhubani-chariot-canvas', 'dual-reflections-cubist-portrait-canvas', 'seven-horses-ocean-dawn-canvas'], collection: 'vastu-paintings', related: ['seven-horses-painting-meaning-and-vastu', 'rising-sun-paintings-in-interior-design', 'how-to-choose-canvas-art-for-a-living-room'] },
  { slug: 'caring-for-canvas-paintings', title: 'Caring for a canvas through an Indian year', seoTitle: 'How to Care for Canvas Paintings at Home | Baga Bay',
    description: 'How to clean and protect a canvas print in Indian conditions: summer sun, monsoon damp, Diwali dust, and what never to use on it.',
    cover: cover('care'), coverAlt: 'Corner of a stretched canvas showing the picture wrapped around its side', date: DATE, minutes: 2,
    works: ['serene-marble-buddha-mandala-canvas', 'seven-horses-ocean-dawn-canvas', 'maa-saraswati-veena-swan-canvas', 'gaja-lakshmi-royal-abundance-canvas'], collection: 'living-room-wall-art', related: ['choosing-the-right-canvas-size', 'how-to-choose-canvas-art-for-a-living-room', 'housewarming-gift-ideas-for-art-lovers'] },
  { slug: 'traditional-indian-art-in-contemporary-homes', title: 'Traditional Indian art in contemporary homes', seoTitle: 'Traditional Indian Art in Contemporary Homes | Baga Bay',
    description: 'Madhubani, Pichwai and temple subjects can look at home in a modern flat. How to balance pattern, choose frames and avoid the theme-room look.',
    cover: cover('contemporary'), coverAlt: 'Kashi canvas in an airy dining room with terracotta, jute and tall windows', date: DATE, minutes: 2,
    works: ['madhubani-twin-peacocks-lotus-canvas', 'pichwai-kamdhenu-cow-lotus-canvas', 'royal-folk-red-elephant-trees-canvas', 'sacred-kashi-ghats-sunrise-canvas'], collection: 'indian-folk-art', related: ['pichwai-art-history-and-meaning', 'styling-spiritual-art-in-modern-indian-homes', 'how-to-choose-canvas-art-for-a-living-room'] },
];
export const findArticle = (slug: string) => ARTICLES.find(a => a.slug === slug);
