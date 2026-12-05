import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type {
  AdminNotification,
  Order,
  Product,
} from '../src/types/commerce';

export interface StoreDatabase {
  orderSequence: number;
  adminCredentialHash: string | null; // format: salt:scryptHex
  autoSyncQikink: boolean;
  qikinkEnv: 'sandbox' | 'live';
  products: Product[];
  orders: Order[];
  notifications: AdminNotification[];
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DATA_FILE = path.join(DATA_DIR, 'bagabay-store.json');

const SESSION_SECRET: Buffer = process.env.SESSION_SECRET
  ? Buffer.from(process.env.SESSION_SECRET, 'utf8')
  : crypto.randomBytes(32);

const SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours
const revokedTokens = new Set<string>();

function buildVariants(prefix: string, p8: number, p16: number, p20: number): Product['variants'] {
  return {
    '8x12': {
      size: '8x12',
      label: '8×12 in',
      dimensionsCm: '20.3 × 30.5 cm',
      priceInr: p8,
      qikinkSku: `BB-${prefix}-8X12`,
      inStock: true,
    },
    '16x20': {
      size: '16x20',
      label: '16×20 in',
      dimensionsCm: '40.6 × 50.8 cm',
      priceInr: p16,
      qikinkSku: `BB-${prefix}-16X20`,
      inStock: true,
    },
    '20x30': {
      size: '20x30',
      label: '20×30 in',
      dimensionsCm: '50.8 × 76.2 cm',
      priceInr: p20,
      qikinkSku: `BB-${prefix}-20X30`,
      inStock: true,
    },
  };
}

const STRETCHED_CANVAS_SPEC =
  '380 GSM Gallery-Wrapped Stretched Canvas · Solid Pinewood Frame · Ready to Hang';

function createInitialProducts(): Product[] {
  return [
    {
      id: 'prod-mahadev-dhyana-canvas',
      slug: 'mahadev-dhyana-stretched-canvas',
      title: 'Mahadev Dhyana Stretched Canvas',
      subtitle: 'Kailash Contemplation & Crescent Moon Edition',
      zodiacSign: 'Lord Shiva',
      category: 'God Artworks',
      description:
        'A serene, high-contrast studio portrait of Lord Shiva in deep meditation beneath the crescent moon. Hand-stretched over a solid kiln-dried pinewood frame and delivered ready to hang.',
      paperSpec: STRETCHED_CANVAS_SPEC,
      imageUrl: '/assets/aistudio/shiv_ji_2_738bda76.webp',
      isInHouseExclusive: true,
      isFeatured: true,
      isBestSeller: true,
      isHotSelling: true,
      status: 'active',
      createdAt: '2026-12-01T09:00:00.000Z',
      variants: buildVariants('SHV', 1099, 1999, 2999),
    },
    {
      id: 'prod-seven-horses-sunset-canvas',
      slug: 'seven-white-horses-golden-sunset-canvas',
      title: 'Seven White Horses Golden Sunset Canvas',
      subtitle: 'Auspicious Vastu Momentum & Solar Horizon',
      zodiacSign: 'Vastu 7 Horses',
      category: 'Astrological Artworks',
      description:
        'Seven luminous white horses galloping across golden water beneath a radiant setting sun — crafted for Vastu career momentum, living rooms, and executive offices as a gallery-wrapped stretched canvas.',
      paperSpec: STRETCHED_CANVAS_SPEC,
      imageUrl: '/assets/aistudio/HORSE_EVE_MOCK_4d8ee12d.webp',
      isInHouseExclusive: true,
      isFeatured: true,
      isBestSeller: true,
      isHotSelling: true,
      status: 'active',
      createdAt: '2026-12-01T09:10:00.000Z',
      variants: buildVariants('HVS', 1199, 2199, 3299),
    },
    {
      id: 'prod-shri-ganesha-floral-canvas',
      slug: 'shri-siddhivinayak-floral-canvas',
      title: 'Shri Siddhivinayak Floral Canvas',
      subtitle: 'Auspicious Vighnaharta Entrance Edition',
      zodiacSign: 'Lord Ganesha',
      category: 'God Artworks',
      description:
        'Warm folk-inspired Shri Ganesha adorned with blossoms and sacred motifs to welcome harmony and new beginnings into foyers, pooja rooms, and family spaces. Gallery-wrapped stretched canvas ready to hang.',
      paperSpec: STRETCHED_CANVAS_SPEC,
      imageUrl: '/assets/aistudio/ganesh_ji_e78fd731.webp',
      isInHouseExclusive: true,
      isFeatured: true,
      isBestSeller: true,
      isHotSelling: true,
      status: 'active',
      createdAt: '2026-12-01T09:20:00.000Z',
      variants: buildVariants('GAN', 1099, 1999, 2999),
    },
    {
      id: 'prod-shri-krishna-lotus-canvas',
      slug: 'shri-krishna-makhan-lotus-canvas',
      title: 'Shri Krishna Makhan & Lotus Canvas',
      subtitle: 'Vrindavan Serenity & Blooming Pink Lotuses',
      zodiacSign: 'Lord Krishna',
      category: 'God Artworks',
      description:
        'An expressive devotional artwork depicting Shri Krishna resting beside golden makhan bowls and blooming lotuses against violet-gold brushwork. Stretched tightly on archival gallery canvas.',
      paperSpec: STRETCHED_CANVAS_SPEC,
      imageUrl: '/assets/aistudio/krishna_ji_5583ea1f.webp',
      isInHouseExclusive: true,
      isFeatured: true,
      isBestSeller: true,
      isHotSelling: true,
      status: 'active',
      createdAt: '2026-12-01T09:30:00.000Z',
      variants: buildVariants('KRS', 1099, 1999, 2999),
    },
    {
      id: 'prod-sacred-kashi-ghats-canvas',
      slug: 'sacred-kashi-ghats-sunrise-canvas',
      title: 'Sacred Kashi Ghats Sunrise Canvas',
      subtitle: 'Varanasi Temple Spires & Ganga Reflections',
      zodiacSign: 'Varanasi',
      category: 'Religious Artworks',
      description:
        'A panoramic architectural homage to the sacred ghats of Kashi glowing under morning sunlight with calm riverboats along the Ganga. Hand-stretched on solid pinewood bars for instant wall impact.',
      paperSpec: STRETCHED_CANVAS_SPEC,
      imageUrl: '/assets/aistudio/kashi_06e92db8.webp',
      isInHouseExclusive: true,
      isFeatured: true,
      isBestSeller: true,
      isHotSelling: true,
      status: 'active',
      createdAt: '2026-12-01T09:40:00.000Z',
      variants: buildVariants('KSH', 1199, 2199, 3299),
    },
    {
      id: 'prod-marble-buddha-mandala-canvas',
      slug: 'serene-marble-buddha-mandala-canvas',
      title: 'Serene Marble Buddha Mandala Canvas',
      subtitle: 'Zen Stillness & Sacred Halo Relief',
      zodiacSign: 'Zen Meditation',
      category: 'Religious Artworks',
      description:
        'Sculptural serene Buddha framed by an intricate mandala halo in calm stone and gilded neutrals — ideal for meditation corners, yoga rooms, and serene bedrooms. Gallery-wrapped stretched canvas.',
      paperSpec: STRETCHED_CANVAS_SPEC,
      imageUrl: '/assets/aistudio/Free_Canvas_Mockup_1-Recovered_79dae295.webp',
      isInHouseExclusive: true,
      isFeatured: true,
      isBestSeller: true,
      isHotSelling: false,
      status: 'active',
      createdAt: '2026-12-01T09:50:00.000Z',
      variants: buildVariants('BUD', 1099, 1999, 2999),
    },
    {
      id: 'prod-surya-dev-madhubani-canvas',
      slug: 'surya-dev-madhubani-chariot-canvas',
      title: 'Surya Dev Madhubani Chariot Canvas',
      subtitle: 'East-Wall Solar Vitality in Mithila Folk Art',
      zodiacSign: 'Surya Sun',
      category: 'Astrological Artworks',
      description:
        'Traditional Madhubani linework celebrating radiant Surya Dev and solar vitality — crafted for east-facing Vastu walls and sunlit studios as a ready-to-hang stretched canvas.',
      paperSpec: STRETCHED_CANVAS_SPEC,
      imageUrl: '/assets/aistudio/suryadevmadhu_a7e92a5e.webp',
      isInHouseExclusive: true,
      isFeatured: true,
      isBestSeller: true,
      isHotSelling: true,
      status: 'active',
      createdAt: '2026-12-01T10:00:00.000Z',
      variants: buildVariants('SUR', 1099, 1999, 2999),
    },
    {
      id: 'prod-seven-horses-crimson-canvas',
      slug: 'seven-galloping-horses-crimson-sun-canvas',
      title: 'Seven Galloping Horses Crimson Sun Canvas',
      subtitle: 'High-Energy Vastu Momentum Statement',
      zodiacSign: 'Vastu 7 Horses',
      category: 'Astrological Artworks',
      description:
        'Bold crimson sunrise energy paired with seven unstoppable horses in motion — designed to bring drive, recognition, and Vastu vitality to modern living spaces and studies.',
      paperSpec: STRETCHED_CANVAS_SPEC,
      imageUrl: '/assets/aistudio/red_horses_9843f6ae.webp',
      isInHouseExclusive: true,
      isFeatured: true,
      isBestSeller: false,
      isHotSelling: true,
      status: 'active',
      createdAt: '2026-12-01T10:10:00.000Z',
      variants: buildVariants('HCR', 1199, 2199, 3299),
    },
    {
      id: 'prod-seven-horses-ocean-canvas',
      slug: 'seven-horses-ocean-dawn-canvas',
      title: 'Seven Horses Ocean Dawn Canvas',
      subtitle: 'Coastal Vastu Flow & Prosperity',
      zodiacSign: 'Vastu 7 Horses',
      category: 'Astrological Artworks',
      description:
        'Seven white horses charging over luminous ocean waves at dawn — blending cool water clarity with upward Vastu prosperity on heavyweight stretched gallery canvas.',
      paperSpec: STRETCHED_CANVAS_SPEC,
      imageUrl: '/assets/aistudio/oceanhorse_2efb48b0.webp',
      isInHouseExclusive: true,
      isFeatured: false,
      isBestSeller: true,
      isHotSelling: false,
      status: 'active',
      createdAt: '2026-12-01T10:20:00.000Z',
      variants: buildVariants('HOC', 1199, 2199, 3299),
    },
    {
      id: 'prod-gaja-lakshmi-canvas',
      slug: 'gaja-lakshmi-royal-abundance-canvas',
      title: 'Gaja Lakshmi Royal Abundance Canvas',
      subtitle: 'Sacred Elephants & Golden Prosperity Blessing',
      zodiacSign: 'Maa Lakshmi',
      category: 'God Artworks',
      description:
        'Regal Gaja Lakshmi composition flanked by ceremonial white elephants symbolizing wealth, auspicious grace, and household stability. Gallery-wrapped stretched canvas ready to hang.',
      paperSpec: STRETCHED_CANVAS_SPEC,
      imageUrl: '/assets/aistudio/gajlaxmi__da216e34.webp',
      isInHouseExclusive: true,
      isFeatured: false,
      isBestSeller: true,
      isHotSelling: true,
      status: 'active',
      createdAt: '2026-12-01T10:30:00.000Z',
      variants: buildVariants('GJL', 1099, 1999, 2999),
    },
    {
      id: 'prod-maa-saraswati-canvas',
      slug: 'maa-saraswati-veena-swan-canvas',
      title: 'Maa Saraswati Veena & Swan Canvas',
      subtitle: 'Wisdom, Music & Pure Lotus Waters',
      zodiacSign: 'Maa Saraswati',
      category: 'God Artworks',
      description:
        'Luminous portrait of Maa Saraswati playing the wooden veena beside a graceful white swan and floating lotuses — crafted for study rooms, creative studios, and libraries.',
      paperSpec: STRETCHED_CANVAS_SPEC,
      imageUrl: '/assets/aistudio/maa_sarawati_68c021e4.webp',
      isInHouseExclusive: true,
      isFeatured: false,
      isBestSeller: false,
      isHotSelling: true,
      status: 'active',
      createdAt: '2026-12-01T10:40:00.000Z',
      variants: buildVariants('SAR', 1099, 1999, 2999),
    },
    {
      id: 'prod-sacred-lotus-river-canvas',
      slug: 'sacred-lotus-river-yantra-rays-canvas',
      title: 'Sacred Lotus River & Yantra Rays Canvas',
      subtitle: 'Radiant Serenity & Cosmic Horizon',
      zodiacSign: 'Sacred Geometry',
      category: 'Religious Artworks',
      description:
        'A meditative landscape where blooming sacred lotuses meet golden sunrays and subtle geometric balance — printed and hand-stretched on archival 380 GSM gallery canvas.',
      paperSpec: STRETCHED_CANVAS_SPEC,
      imageUrl: '/assets/aistudio/lotuscene_a7a33d0e.webp',
      isInHouseExclusive: true,
      isFeatured: false,
      isBestSeller: false,
      isHotSelling: false,
      status: 'active',
      createdAt: '2026-12-01T10:50:00.000Z',
      variants: buildVariants('LOT', 999, 1899, 2899),
    },
    {
      id: 'prod-neem-karoli-baba-canvas',
      slug: 'neem-karoli-baba-kainchi-dham-canvas',
      title: 'Neem Karoli Baba Kainchi Dham Canvas',
      subtitle: 'Devotional Maharaj Ji Grace Edition',
      zodiacSign: 'Bhakti',
      category: 'Religious Artworks',
      description:
        'Warm devotional portrait honoring Neem Karoli Baba (Maharaj Ji) in comforting hues — crafted for home altars, living spaces, and gifting as a ready-to-hang stretched canvas.',
      paperSpec: STRETCHED_CANVAS_SPEC,
      imageUrl: '/assets/aistudio/maharaj_ji_2d69766b.webp',
      isInHouseExclusive: true,
      isFeatured: false,
      isBestSeller: true,
      isHotSelling: true,
      status: 'active',
      createdAt: '2026-12-01T11:00:00.000Z',
      variants: buildVariants('NKB', 1099, 1999, 2999),
    },
    {
      id: 'prod-pichwai-kamdhenu-canvas',
      slug: 'pichwai-kamdhenu-cow-lotus-canvas',
      title: 'Pichwai Kamdhenu Cow & Lotus Canvas',
      subtitle: 'Nathdwara Heritage & Sacred Abundance',
      zodiacSign: 'Pichwai Vastu',
      category: 'Religious Artworks',
      description:
        'Classic Pichwai-inspired sacred Kamdhenu surrounded by lotus blooms symbolizing nourishment, peace, and Vastu harmony. Gallery-wrapped stretched canvas with deep archival pigments.',
      paperSpec: STRETCHED_CANVAS_SPEC,
      imageUrl: '/assets/aistudio/kamdhenu_966fd797.webp',
      isInHouseExclusive: true,
      isFeatured: false,
      isBestSeller: true,
      isHotSelling: false,
      status: 'active',
      createdAt: '2026-12-01T11:10:00.000Z',
      variants: buildVariants('KAM', 1099, 1999, 2999),
    },
    {
      id: 'prod-royal-folk-elephant-canvas',
      slug: 'royal-folk-red-elephant-trees-canvas',
      title: 'Royal Folk Red Elephant & Trees Canvas',
      subtitle: 'Auspicious Vastu Strength & Heritage Motif',
      zodiacSign: 'Vastu Elephant',
      category: 'Astrological Artworks',
      description:
        'Hand-illustrated folk art terracotta elephant draped in a solar tapestry framed by lush botanical trees and auspicious fish borders — a joyful horizontal stretched canvas centerpiece.',
      paperSpec: STRETCHED_CANVAS_SPEC,
      imageUrl: '/assets/aistudio/horelephant_c4138d7c.webp',
      isInHouseExclusive: true,
      isFeatured: false,
      isBestSeller: false,
      isHotSelling: true,
      status: 'active',
      createdAt: '2026-12-01T11:20:00.000Z',
      variants: buildVariants('ELP', 1099, 1999, 2999),
    },
    {
      id: 'prod-madhubani-twin-peacocks-canvas',
      slug: 'madhubani-twin-peacocks-lotus-canvas',
      title: 'Madhubani Twin Peacocks & Lotus Canvas',
      subtitle: 'Symmetrical Harmony & Folk Art Joy',
      zodiacSign: 'Madhubani Art',
      category: 'Astrological Artworks',
      description:
        'Vibrant turquoise twin peacocks mirrored around a blooming crimson lotus in detailed Mithila folk style — brings partnership harmony and color to dining and living walls.',
      paperSpec: STRETCHED_CANVAS_SPEC,
      imageUrl: '/assets/aistudio/peamadhu1_ef27d6e4.webp',
      isInHouseExclusive: true,
      isFeatured: false,
      isBestSeller: false,
      isHotSelling: false,
      status: 'active',
      createdAt: '2026-12-01T11:30:00.000Z',
      variants: buildVariants('PEA', 1099, 1999, 2999),
    },
    {
      id: 'prod-kundalini-ink-meditation-canvas',
      slug: 'kundalini-awakening-ink-meditation-canvas',
      title: 'Kundalini Awakening Ink Meditation Canvas',
      subtitle: 'Monochrome Cosmic Flow & Inner Stillness',
      zodiacSign: 'Meditation',
      category: 'Astrological Artworks',
      description:
        'Dramatic monochrome ink study depicting rising kundalini energy flowing upward from a seated yogi — tailored for minimal modern interiors and focused creative studios.',
      paperSpec: STRETCHED_CANVAS_SPEC,
      imageUrl: '/assets/aistudio/lmeditate_a4610cbd.webp',
      isInHouseExclusive: true,
      isFeatured: false,
      isBestSeller: false,
      isHotSelling: true,
      status: 'active',
      createdAt: '2026-12-01T11:40:00.000Z',
      variants: buildVariants('KND', 999, 1899, 2899),
    },
    {
      id: 'prod-dual-reflections-cubist-canvas',
      slug: 'dual-reflections-cubist-portrait-canvas',
      title: 'Dual Reflections Cubist Portrait Canvas',
      subtitle: 'Expressive Polarity & Contemporary Art',
      zodiacSign: 'Contemporary Art',
      category: 'Astrological Artworks',
      description:
        'Bold modern cubist portrait exploring twin perspectives and expressive duality — stretched over a museum-depth pinewood frame for contemporary apartments and studios.',
      paperSpec: STRETCHED_CANVAS_SPEC,
      imageUrl: '/assets/aistudio/tqo_face_cb4f50f5.webp',
      isInHouseExclusive: true,
      isFeatured: false,
      isBestSeller: false,
      isHotSelling: false,
      status: 'active',
      createdAt: '2026-12-01T11:50:00.000Z',
      variants: buildVariants('DUA', 999, 1899, 2899),
    },
  ];
}

function createSeedOrders(): Order[] {
  return [
    {
      id: 'ord-seed-1001',
      orderNumber: 'BB2612020001',
      createdAt: '2026-12-02T14:22:00.000Z',
      gateway: 'Prepaid',
      status: 'shipped',
      items: [
        {
          productId: 'prod-seven-horses-sunset-canvas',
          title: 'Seven White Horses Golden Sunset Canvas',
          size: '20x30',
          sku: 'BB-HVS-20X30',
          unitPriceInr: 3299,
          quantity: 1,
          lineTotalInr: 3299,
          imageUrl: '/assets/aistudio/HORSE_EVE_MOCK_4d8ee12d.webp',
        },
      ],
      subtotalInr: 3299,
      discountInr: 495,
      shippingInr: 0,
      totalInr: 2804,
      shippingAddress: {
        firstName: 'Ananya',
        lastName: 'Deshmukh',
        email: 'ananya.deshmukh@example.in',
        phone: '9820411290',
        address1: '702 Sea Breeze Apartments, Carter Road',
        address2: 'Bandra West',
        city: 'Mumbai',
        province: 'Maharashtra',
        zip: '400050',
        countryCode: 'IN',
      },
      qikinkSyncState: 'synced_sandbox',
      qikinkOrderId: 'FP-SBX-88412',
      qikinkSyncedAt: '2026-12-02T14:25:10.000Z',
      qikinkLastResponse: 'Accepted by canvas studio fulfillment queue (20×30 Stretched Canvas)',
    },
    {
      id: 'ord-seed-1002',
      orderNumber: 'BB2612030002',
      createdAt: '2026-12-03T09:48:00.000Z',
      gateway: 'Prepaid',
      status: 'pending',
      items: [
        {
          productId: 'prod-shri-ganesha-floral-canvas',
          title: 'Shri Siddhivinayak Floral Canvas',
          size: '16x20',
          sku: 'BB-GAN-16X20',
          unitPriceInr: 1999,
          quantity: 1,
          lineTotalInr: 1999,
          imageUrl: '/assets/aistudio/ganesh_ji_e78fd731.webp',
        },
        {
          productId: 'prod-sacred-kashi-ghats-canvas',
          title: 'Sacred Kashi Ghats Sunrise Canvas',
          size: '20x30',
          sku: 'BB-KSH-20X30',
          unitPriceInr: 3299,
          quantity: 1,
          lineTotalInr: 3299,
          imageUrl: '/assets/aistudio/kashi_06e92db8.webp',
        },
      ],
      subtotalInr: 5298,
      discountInr: 795,
      shippingInr: 0,
      totalInr: 4503,
      shippingAddress: {
        firstName: 'Rohan',
        lastName: 'Malhotra',
        email: 'rohan.malhotra@example.in',
        phone: '9811349087',
        address1: '18 Defence Colony, Block C',
        address2: 'Second Floor',
        city: 'New Delhi',
        province: 'Delhi',
        zip: '110024',
        countryCode: 'IN',
      },
      qikinkSyncState: 'not_synced',
    },
    {
      id: 'ord-seed-1003',
      orderNumber: 'BB2612040003',
      createdAt: '2026-12-04T07:15:00.000Z',
      gateway: 'COD',
      status: 'pending',
      items: [
        {
          productId: 'prod-mahadev-dhyana-canvas',
          title: 'Mahadev Dhyana Stretched Canvas',
          size: '16x20',
          sku: 'BB-SHV-16X20',
          unitPriceInr: 1999,
          quantity: 1,
          lineTotalInr: 1999,
          imageUrl: '/assets/aistudio/shiv_ji_2_738bda76.webp',
        },
      ],
      subtotalInr: 1999,
      discountInr: 0,
      shippingInr: 0,
      totalInr: 1999,
      shippingAddress: {
        firstName: 'Meera',
        lastName: 'Krishnan',
        email: 'meera.krishnan@example.in',
        phone: '9900187234',
        address1: '412 12th Main Road, HAL 2nd Stage',
        address2: 'Indiranagar',
        city: 'Bengaluru',
        province: 'Karnataka',
        zip: '560038',
        countryCode: 'IN',
      },
      qikinkSyncState: 'not_synced',
    },
  ];
}

function createSeedNotifications(): AdminNotification[] {
  return [
    {
      id: 'notif-seed-1',
      type: 'new_order',
      title: 'New Order #BB2612040003',
      message:
        'Meera Krishnan ordered 1× Mahadev Dhyana Stretched Canvas (16×20 in) — ₹1,999 COD. Ready for fulfillment dispatch.',
      orderId: 'ord-seed-1003',
      orderNumber: 'BB2612040003',
      createdAt: '2026-12-04T07:15:00.000Z',
      read: false,
    },
    {
      id: 'notif-seed-2',
      type: 'new_order',
      title: 'New Bundle Order #BB2612030002',
      message:
        'Rohan Malhotra ordered Shri Siddhivinayak Floral Canvas (16×20) + Sacred Kashi Ghats Sunrise Canvas (20×30) — ₹4,503 Prepaid.',
      orderId: 'ord-seed-1002',
      orderNumber: 'BB2612030002',
      createdAt: '2026-12-03T09:48:00.000Z',
      read: false,
    },
  ];
}

let cachedDb: StoreDatabase | null = null;

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

export function loadStore(): StoreDatabase {
  if (cachedDb) return cachedDb;
  ensureDataDir();
  if (fs.existsSync(DATA_FILE)) {
    try {
      const raw = fs.readFileSync(DATA_FILE, 'utf8');
      const parsed = JSON.parse(raw) as StoreDatabase;
      if (parsed && Array.isArray(parsed.products) && Array.isArray(parsed.orders)) {
        if (parsed.qikinkEnv !== 'live' && parsed.qikinkEnv !== 'sandbox') {
          parsed.qikinkEnv = 'sandbox';
        }
        // Auto-migrate legacy placeholder catalog to the 18 primary stretched canvas mockups
        const validCats = new Set(['Astrological Artworks', 'Religious Artworks', 'God Artworks']);
        const hasLegacyCatalog =
          parsed.products.some((p) => !validCats.has(p.category)) ||
          parsed.products.some(
            (p) => p.id === 'prod-navagraha-mandala' || p.imageUrl.startsWith('slot:')
          ) ||
          !parsed.products.some((p) => p.imageUrl.startsWith('/assets/aistudio/'));

        if (hasLegacyCatalog) {
          parsed.products = createInitialProducts();
          const hasLegacySeedOrders = parsed.orders.some((o) =>
            o.items.some((i) => i.imageUrl.startsWith('slot:'))
          );
          if (hasLegacySeedOrders) {
            parsed.orders = createSeedOrders();
            parsed.notifications = createSeedNotifications();
          }
          saveStore(parsed);
        } else {
          const signPrefixRe =
            /^(Aries|Taurus|Gemini|Cancer|Leo|Virgo|Libra|Scorpio|Sagittarius|Capricorn|Aquarius|Pisces)\s*·\s*/i;
          let cleanedTags = false;
          parsed.products = parsed.products.map((p) => {
            const cleaned = p.zodiacSign.replace(signPrefixRe, '');
            if (cleaned !== p.zodiacSign) cleanedTags = true;
            return {
              ...p,
              zodiacSign: cleaned,
              isBestSeller: Boolean(p.isBestSeller),
              isHotSelling: Boolean(p.isHotSelling),
            };
          });
          if (cleanedTags) {
            saveStore(parsed);
          }
        }
        cachedDb = parsed;
        return cachedDb;
      }
    } catch {
      // Fallback to fresh seed if corrupted
    }
  }

  cachedDb = {
    orderSequence: 4,
    adminCredentialHash: null,
    autoSyncQikink: false,
    qikinkEnv: 'sandbox',
    products: createInitialProducts(),
    orders: createSeedOrders(),
    notifications: createSeedNotifications(),
  };
  saveStore(cachedDb);
  return cachedDb;
}

export function saveStore(db: StoreDatabase): void {
  ensureDataDir();
  cachedDb = db;
  const tmpFile = `${DATA_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tmpFile, DATA_FILE);
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPasswordHash(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

export function isAdminBootstrapRequired(): boolean {
  const db = loadStore();
  return !db.adminCredentialHash;
}

export function verifyAdminPassword(password: string): boolean {
  const db = loadStore();
  if (!db.adminCredentialHash) return false;
  return verifyPasswordHash(password, db.adminCredentialHash);
}

export function issueAdminToken(): { token: string; expiresAt: string } {
  const exp = Date.now() + SESSION_TTL_MS;
  const nonce = crypto.randomBytes(12).toString('hex');
  const payload = Buffer.from(JSON.stringify({ sub: 'admin@bagabay.in', exp, nonce })).toString(
    'base64url'
  );
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return {
    token: `${payload}.${sig}`,
    expiresAt: new Date(exp).toISOString(),
  };
}

export function verifyAdminToken(token: string): boolean {
  if (!token || revokedTokens.has(token)) return false;
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [payload, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return false;
  }

  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      sub?: string;
      exp?: number;
    };
    return (
      decoded.sub === 'admin@bagabay.in' &&
      typeof decoded.exp === 'number' &&
      decoded.exp > Date.now()
    );
  } catch {
    return false;
  }
}

export function revokeAdminToken(token: string): void {
  if (token) {
    revokedTokens.add(token);
  }
}
