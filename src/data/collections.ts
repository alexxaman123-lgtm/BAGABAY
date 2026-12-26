import type { Product } from '../types/commerce';

/**
 * Themed pages that group existing artworks around something people look for. A page is published only while at least
 * three of its artworks are on sale, so none of them can turn into an empty or near-empty page.
 */
export interface Collection {
  slug: string; name: string; h1: string;
  seoTitle: string; seoDescription: string;
  intro: string;
  /** Catalogue slugs, in hanging order. */
  works: string[];
  /** The work that stands for the collection where all of them are listed. */
  cover: string;
  sections: { heading: string; paragraphs: string[] }[];
  questions: { question: string; answer: string }[];
  journal: string[];
  related: string[];
}

export const COLLECTIONS: Collection[] = [
  {
    slug: 'god-paintings', name: 'God paintings', h1: 'God paintings for the home',
    seoTitle: 'God Paintings for Home on Canvas | Baga Bay',
    seoDescription: 'Shiva, Ganesha, Krishna, Hanuman, Kali, Lakshmi, Saraswati and Surya on gallery-wrapped canvas. God paintings for home temples and living rooms.',
    intro: 'Eight deities, printed to order on canvas. Some are painterly and dramatic, others soft enough for a bedroom or a study.',
    works: ['mahadev-dhyana-stretched-canvas', 'shri-siddhivinayak-floral-canvas', 'shri-krishna-makhan-lotus-canvas', 'gaja-lakshmi-royal-abundance-canvas', 'maa-saraswati-veena-swan-canvas', 'surya-dev-madhubani-chariot-canvas', 'hanuman-meditation-mandala-canvas', 'mahadev-blue-gold-storm-canvas', 'maa-kali-crimson-gold-canvas', 'maa-kali-madhubani-canvas'],
    cover: 'shri-siddhivinayak-floral-canvas',
    sections: [
      { heading: 'Choosing a deity for a room', paragraphs: [
        'Most people begin with the deity their family already prays to. If you are choosing for a particular room, the subject can guide you: Saraswati with her veena suits a study or music room, Ganesha is traditionally placed near an entrance, and a meditating Shiva sits naturally in a quiet corner.',
        'For a home temple, measure the wall above the mandir first. A portrait canvas of 16 × 20 inches suits a narrow alcove. A 24 × 36 inch canvas is better on an open wall, where it can be seen from across the room.'] },
      { heading: 'Placing devotional art with respect', paragraphs: [
        'Customs vary between families and regions. Common ones are to hang the image at or above eye level, keep the wall clean and well lit, and avoid the wall of a bathroom or the space beside a shoe rack. Follow your own family practice where it differs.'] },
    ],
    questions: [
      { question: 'Are these hand-painted?', answer: 'No. They are original designs printed on 380 GSM canvas, then stretched over pinewood. Each one is made to order.' },
      { question: 'Can I hang a god painting in a living room?', answer: 'Yes, many homes do. Choose a clean, uncluttered wall at a comfortable viewing height, away from the television if you can.' },
    ],
    journal: ['styling-spiritual-art-in-modern-indian-homes', 'nataraja-symbolism-in-indian-art', 'radha-krishna-paintings-meaning'],
    related: ['spiritual-wall-art', 'vastu-paintings', 'housewarming-gifts'],
  },
  {
    slug: 'spiritual-wall-art', name: 'Spiritual wall art', h1: 'Spiritual wall art',
    seoTitle: 'Spiritual Wall Art on Canvas, Buddha to Kashi | Baga Bay',
    seoDescription: 'Buddha, Kashi, lotus rivers and meditation in ink. Spiritual wall art on canvas for prayer corners, bedrooms and yoga rooms across India.',
    intro: 'Quieter pieces for rooms where you sit still: a marble Buddha, the ghats of Varanasi at first light, one lotus on a quiet river, a figure in meditation.',
    works: ['serene-marble-buddha-mandala-canvas', 'sacred-kashi-ghats-sunrise-canvas', 'sacred-lotus-river-yantra-rays-canvas', 'kundalini-awakening-ink-meditation-canvas', 'neem-karoli-baba-kainchi-dham-canvas', 'mahadev-dhyana-stretched-canvas', 'buddha-radiant-colour-canvas', 'meditation-colour-flow-canvas', 'golden-om-lotus-canvas', 'hanuman-meditation-mandala-canvas', 'pagoda-in-spring-canvas'],
    cover: 'serene-marble-buddha-mandala-canvas',
    sections: [
      { heading: 'For a meditation corner', paragraphs: [
        'You will usually look at this wall while seated on the floor, so hang the art lower than you would in a living room. Sit down, look straight ahead, and place the centre of the canvas a little above that line.',
        'If you meditate with open eyes, a picture with few elements is easier to rest on. Kundalini is almost entirely black and off-white. Serene Buddha has more colour, but a single still face.'] },
      { heading: 'For a bedroom', paragraphs: [
        'Landscape canvases sit well above a headboard. Lotus River and Kashi both have a low horizon and cool water in the foreground, which keeps the wall calm even at 24 × 36 inches.'] },
    ],
    questions: [
      { question: 'Which size works above a double bed?', answer: 'A 36 × 24 inch landscape canvas covers a little over half the width of a 5 foot bed. That is slightly narrow on its own, so leave the wall otherwise empty or pair it with two lamps.' },
    ],
    journal: ['styling-spiritual-art-in-modern-indian-homes', 'choosing-the-right-canvas-size', 'caring-for-canvas-paintings'],
    related: ['god-paintings', 'living-room-wall-art', 'indian-folk-art'],
  },
  {
    slug: 'vastu-paintings', name: 'Vastu paintings', h1: 'Vastu paintings for home',
    seoTitle: 'Vastu Paintings for Home on Canvas | Baga Bay',
    seoDescription: 'Seven horses, Surya, Gaja Lakshmi, elephants and the Kamdhenu cow: subjects traditionally chosen for Vastu, with honest notes on placement.',
    intro: 'Subjects that Vastu practitioners have long recommended for the home, with the traditional placement for each. We describe the tradition. We do not promise results.',
    works: ['seven-white-horses-golden-sunset-canvas', 'seven-galloping-horses-crimson-sun-canvas', 'surya-dev-madhubani-chariot-canvas', 'gaja-lakshmi-royal-abundance-canvas', 'pichwai-kamdhenu-cow-lotus-canvas', 'royal-folk-red-elephant-trees-canvas', 'seven-horses-ocean-dawn-canvas', 'seven-horses-celestial-sea-canvas', 'airavata-seven-trunks-canvas', 'white-elephant-sunrise-canvas'],
    cover: 'gaja-lakshmi-royal-abundance-canvas',
    sections: [
      { heading: 'Traditional placement, subject by subject', paragraphs: [
        'Seven horses: many practitioners favour a south wall, and others prefer north or east. The most common shared advice is that the horses should run into the room rather than towards a door.',
        'Surya: an east wall, where the sun rises. Gaja Lakshmi: north or north-east, in a prayer space or a bright part of the home. The Kamdhenu cow and calf: a dining room, kitchen or prayer space. Elephants: near an entrance.'] },
      { heading: 'How to use this advice', paragraphs: [
        'Vastu is a body of belief and building tradition, and its guidance differs from one practitioner to the next. If you follow it closely, ask the person your family trusts. If you are simply drawn to the picture, hang it where you will see it most and where the light is kind to it.'] },
    ],
    questions: [
      { question: 'Will a Vastu painting bring wealth or success?', answer: 'We cannot promise that, and nobody honestly can. These are traditional associations that many people find meaningful.' },
      { question: 'Which direction is right for seven horses?', answer: 'Sources disagree. South is named most often, with north and east close behind. Our guide sets out the different views.' },
    ],
    journal: ['seven-horses-painting-meaning-and-vastu', 'rising-sun-paintings-in-interior-design', 'housewarming-gift-ideas-for-art-lovers'],
    related: ['seven-horses-paintings', 'god-paintings', 'housewarming-gifts'],
  },
  {
    slug: 'seven-horses-paintings', name: 'Seven horses paintings', h1: 'Seven horses paintings',
    seoTitle: 'Seven Horses Painting on Canvas | Baga Bay',
    seoDescription: 'Four 7 horses paintings on canvas: golden sunset, crimson sun, ocean dawn and an upright violet sea. How they differ, and where people place them.',
    intro: 'Four versions of one subject. The horses are the same in number and very different in mood, so choose by the light in your room.',
    works: ['seven-white-horses-golden-sunset-canvas', 'seven-galloping-horses-crimson-sun-canvas', 'seven-horses-ocean-dawn-canvas', 'seven-horses-celestial-sea-canvas'],
    cover: 'seven-white-horses-golden-sunset-canvas',
    sections: [
      { heading: 'Which one suits your room', paragraphs: [
        'Golden Horses is the warmest: white horses, orange sky, water lit from behind. It holds its own against wood furniture and cream walls. Crimson Horses has the strongest contrast and works best as the only picture on a wall. Ocean Horses is the calm one, in dawn colours that sit easily with grey, blue and white.',
        'These three are landscape canvases, in 30 × 20 and 36 × 24 inches. Above a three-seat sofa, take the larger size. Saptashva on Celestial Seas is the upright one, for the narrow wall beside a door or at the end of a hallway, and it starts at 8 × 12 inches.'] },
      { heading: 'What the seven horses refer to', paragraphs: [
        'In Hindu imagery, seven horses draw the chariot of Surya, the sun. The free-running herd is a modern descendant of that image. Popular Vastu practice links it with progress and steady energy. This is belief rather than something that can be tested.'] },
    ],
    questions: [
      { question: 'Should the horses face left or right?', answer: 'There is no fixed rule. The usual traditional advice is that they should run into the room, not out through a door or window.' },
      { question: 'Can I hang seven horses in a bedroom?', answer: 'Opinions differ. Some Vastu guides advise against it because the subject is so active. A living room or study is the more usual choice.' },
    ],
    journal: ['seven-horses-painting-meaning-and-vastu', 'choosing-the-right-canvas-size', 'rising-sun-paintings-in-interior-design'],
    related: ['vastu-paintings', 'living-room-wall-art', 'housewarming-gifts'],
  },
  {
    slug: 'indian-folk-art', name: 'Indian folk art', h1: 'Indian folk art on canvas',
    seoTitle: 'Indian Folk Art on Canvas, Madhubani & Pichwai | Baga Bay',
    seoDescription: 'Canvas prints in the Madhubani and Pichwai manner: peacocks, Surya, Maa Kali, the Kamdhenu cow and a royal elephant. Printed to order in India.',
    intro: 'Flat colour, confident line and no empty corners. Six designs that borrow from Madhubani, Pichwai and the wider language of Indian folk painting.',
    works: ['madhubani-twin-peacocks-lotus-canvas', 'pichwai-kamdhenu-cow-lotus-canvas', 'surya-dev-madhubani-chariot-canvas', 'royal-folk-red-elephant-trees-canvas', 'madhubani-peacock-garden-canvas', 'maa-kali-madhubani-canvas'],
    cover: 'madhubani-peacock-garden-canvas',
    sections: [
      { heading: 'In the manner of, and why we say so', paragraphs: [
        'These are printed canvases, designed after folk traditions. They are not hand-painted by Mithila or Nathdwara artists. If you want an original Madhubani or Pichwai painting, please buy one from the artists and cooperatives who keep those traditions alive.'] },
      { heading: 'What to look for in each style', paragraphs: [
        'Madhubani, from the Mithila region of Bihar, fills every gap with pattern: fish, flowers, leaves and fine parallel lines. Pichwai began as painted cloth hung behind the image of Shrinathji at Nathdwara, and lotuses and cows are among its best-loved subjects.'] },
      { heading: 'Hanging bold pattern', paragraphs: [
        'Strong pattern needs quiet around it. Give a folk canvas a plain wall, and repeat one of its colours once elsewhere in the room, in a cushion or a lamp. Kamdhenu’s deep pink looks especially good beside dark wood and brass.'] },
    ],
    questions: [
      { question: 'Is this real Madhubani or Pichwai painting?', answer: 'No. They are original digital designs in those styles, printed on canvas. We would rather be clear about that.' },
    ],
    journal: ['pichwai-art-history-and-meaning', 'traditional-indian-art-in-contemporary-homes', 'housewarming-gift-ideas-for-art-lovers'],
    related: ['god-paintings', 'living-room-wall-art', 'vastu-paintings'],
  },
  {
    slug: 'living-room-wall-art', name: 'Living room wall art', h1: 'Wall art for the living room',
    seoTitle: 'Living Room Wall Art, Large Canvas Prints | Baga Bay',
    seoDescription: 'Large landscape and square canvases for the wall above a sofa, up to 36 × 24 and 36 × 36 inches, with a simple way to choose the right size.',
    intro: 'The wall above the sofa usually asks for something wide. These are our landscape and square designs that hold a large wall on their own.',
    works: ['sacred-kashi-ghats-sunrise-canvas', 'seven-white-horses-golden-sunset-canvas', 'pichwai-kamdhenu-cow-lotus-canvas', 'sacred-lotus-river-yantra-rays-canvas', 'madhubani-twin-peacocks-lotus-canvas', 'gaja-lakshmi-royal-abundance-canvas', 'royal-folk-red-elephant-trees-canvas', 'seven-horses-ocean-dawn-canvas', 'white-elephant-sunrise-canvas', 'royal-peacock-crown-canvas', 'buddha-radiant-colour-canvas', 'golden-royal-mandala-canvas'],
    cover: 'sacred-kashi-ghats-sunrise-canvas',
    sections: [
      { heading: 'Size in one minute', paragraphs: [
        'Measure the sofa. Designers usually suggest art between half and three quarters of its width. A two-seat sofa of about 150 cm suits a 36 inch canvas (91 cm). A three-seat sofa of 200 cm or more can take a 36 inch canvas with space around it, or two canvases side by side.',
        'Leave roughly 15 to 25 cm between the top of the sofa and the bottom of the canvas. If it floats much higher than that, it stops belonging to the furniture.'] },
      { heading: 'Colour', paragraphs: [
        'Pick up one colour from the room, not all of them. Kashi and Golden Horses are warm and sit well with wood and cream. Lotus River is deep green and gold, and quieter. Kamdhenu and Twin Peacocks bring the colour with them, so keep the rest simple.'] },
    ],
    questions: [
      { question: 'What is the largest canvas you make?', answer: 'For square designs, 36 × 36 inches. For landscape designs, 36 × 24 inches. For portrait designs, 24 × 36 inches.' },
      { question: 'Does it need a frame?', answer: 'No. The picture continues around the sides, so a stretched canvas looks finished as it is. Box and floater frames are available in larger sizes if you prefer an edge.' },
    ],
    journal: ['how-to-choose-canvas-art-for-a-living-room', 'choosing-the-right-canvas-size', 'traditional-indian-art-in-contemporary-homes'],
    related: ['seven-horses-paintings', 'indian-folk-art', 'spiritual-wall-art'],
  },
  {
    slug: 'housewarming-gifts', name: 'Housewarming gifts', h1: 'Art as a housewarming gift',
    seoTitle: 'Housewarming Gifts, Canvas Art for Griha Pravesh | Baga Bay',
    seoDescription: 'Canvas art for a griha pravesh or new home: Ganesha, Lakshmi, Kashi, peacocks and elephants, with advice on choosing for someone else’s walls.',
    intro: 'A new home has more empty walls than anything else. These subjects make good gifts because their meaning is easy to share.',
    works: ['shri-siddhivinayak-floral-canvas', 'gaja-lakshmi-royal-abundance-canvas', 'sacred-kashi-ghats-sunrise-canvas', 'madhubani-twin-peacocks-lotus-canvas', 'royal-folk-red-elephant-trees-canvas', 'pichwai-kamdhenu-cow-lotus-canvas', 'diya-golden-light-canvas', 'sacred-shankh-gold-canvas', 'shubh-swastik-marigold-canvas', 'couple-cycle-ride-canvas'],
    cover: 'diya-golden-light-canvas',
    sections: [
      { heading: 'Choosing for someone else', paragraphs: [
        'If the family is devotional, Ganesha is the traditional choice for a beginning and Lakshmi for a home. If you are not sure, choose a subject without a deity: the Kashi ghats, a pair of peacocks, a folk elephant.',
        'Stay with a middle size unless you have seen the wall. On a portrait design that is 16 × 20 inches, and on a square one 18 × 18. Both fit a hallway or a shelf if the main wall is taken.'] },
      { heading: 'Timing', paragraphs: [
        'Every canvas is made to order, so allow for that before a fixed date. Each product page shows an estimated delivery date. Treat it as an estimate, and order with a few days to spare for a griha pravesh.'] },
    ],
    questions: [
      { question: 'Can it be delivered to their address?', answer: 'Yes. Enter the recipient’s address and phone number at checkout, as the courier may need to call them.' },
      { question: 'Can they exchange it?', answer: 'Canvases are made to order, so we cannot accept returns for change of mind. Damage and defects are covered. Please see our refund policy.' },
    ],
    journal: ['housewarming-gift-ideas-for-art-lovers', 'styling-spiritual-art-in-modern-indian-homes', 'choosing-the-right-canvas-size'],
    related: ['god-paintings', 'indian-folk-art', 'living-room-wall-art'],
  },
  {
    slug: 'modern-wall-art', name: 'Modern wall art', h1: 'Modern and abstract wall art',
    seoTitle: 'Modern and Abstract Canvas Wall Art | Baga Bay',
    seoDescription: 'Ink portraits, teal and ochre geometry, marbled blue and a little pop art. Modern canvas wall art for apartments, studios and offices across India.',
    intro: 'Pieces without a deity or a tradition behind them. Some are nearly black and white, some are loud on purpose.',
    works: ['abstract-essence-ink-canvas', 'modern-geometry-teal-ochre-canvas', 'crescent-blue-ink-canvas', 'dual-reflections-cubist-portrait-canvas', 'cosmic-balance-galaxy-canvas', 'stay-positive-spectrum-canvas', 'curious-goose-pop-art-canvas', 'crimson-giraffe-turquoise-canvas', 'king-and-knight-chess-canvas'],
    cover: 'modern-geometry-teal-ochre-canvas',
    sections: [
      { heading: 'Start with how much colour you want', paragraphs: [
        'Abstract Essence, Cosmic Balance and King and Knight stay with black, white and cream and go with almost any furniture. Modern Geometry brings teal and ochre together, so a cushion or a chair in either colour is enough to tie it to the room. Crescent in Blue Ink is one strong colour from edge to edge.',
        'Stay Positive Spectrum, The Curious Goose and Crimson Giraffe Reverie are the bright ones. Give each a plain wall and let it be the only bold thing on it.'] },
      { heading: 'Where modern pieces work best', paragraphs: [
        'All of these are upright canvases. They suit the wall between two windows, a desk corner, a stairwell or the end of a hallway. Two of them side by side, in the same size and with a hand’s width between them, can fill the wall above a sofa.'] },
    ],
    questions: [
      { question: 'Can I mix modern art with devotional art?', answer: 'Yes. Many homes keep devotional pieces in the prayer corner and hang modern ones in the living room or study. Repeating one colour, such as gold or blue, helps the two feel like one home.' },
    ],
    journal: ['how-to-choose-canvas-art-for-a-living-room', 'choosing-the-right-canvas-size', 'caring-for-canvas-paintings'],
    related: ['animal-and-bird-paintings', 'living-room-wall-art', 'mandala-wall-art'],
  },
  {
    slug: 'animal-and-bird-paintings', name: 'Animals and birds', h1: 'Animal and bird paintings',
    seoTitle: 'Animal and Bird Paintings on Canvas | Baga Bay',
    seoDescription: 'Koi, elephants, peacocks, a forest stag and a raven by moonlight. Animal and bird paintings on canvas, gallery-wrapped and delivered across India.',
    intro: 'Koi in slow circles, elephants in the forest, peacocks in gold. Some carry a traditional meaning, others are simply good company on a wall.',
    works: ['golden-koi-harmony-canvas', 'yin-yang-koi-canvas', 'celestial-forest-stag-canvas', 'forest-elephant-dawn-canvas', 'white-elephant-sunrise-canvas', 'ornate-elephant-swirls-canvas', 'golden-peacock-peonies-canvas', 'royal-peacock-crown-canvas', 'moonlit-raven-canvas', 'bird-hibiscus-bloom-canvas'],
    cover: 'celestial-forest-stag-canvas',
    sections: [
      { heading: 'What the animals stand for', paragraphs: [
        'In India the elephant is a sign of strength and good fortune and is often placed near an entrance. The peacock is linked with Krishna and Kartikeya. In Feng Shui a pair of koi stands for harmony and abundance. These are traditions, and people read them in their own way.'] },
      { heading: 'Matching the picture to the room', paragraphs: [
        'Dark grounds, such as Golden Koi Harmony and Vihang in Bloom, glow under a warm lamp and suit a dining room or a bedroom. Celestial Forest and Moonlit Raven are calm enough for a reading corner. White Elephant at Sunrise and Royal Peacock Splendour are landscape canvases, made for the wall above a sofa or a bed.'] },
    ],
    questions: [
      { question: 'Which of these suit a child’s room?', answer: 'Celestial Forest is the gentlest, with its stag and small birds. The Curious Goose and Crimson Giraffe Reverie, on our modern wall art page, are the playful ones.' },
    ],
    journal: ['how-to-choose-canvas-art-for-a-living-room', 'housewarming-gift-ideas-for-art-lovers', 'choosing-the-right-canvas-size'],
    related: ['modern-wall-art', 'indian-folk-art', 'vastu-paintings'],
  },
  {
    slug: 'mandala-wall-art', name: 'Mandala wall art', h1: 'Mandala wall art',
    seoTitle: 'Mandala Wall Art on Canvas, Set of Three | Baga Bay',
    seoDescription: 'Three square mandala canvases: crimson and blue on cream, a full golden mandala, and one in mint and coral. Hang one alone or all three together.',
    intro: 'Three square mandalas drawn to hang together, each strong enough to hang alone.',
    works: ['crimson-blue-mandala-canvas', 'golden-royal-mandala-canvas', 'mint-coral-mandala-canvas'],
    cover: 'golden-royal-mandala-canvas',
    sections: [
      { heading: 'One, or all three', paragraphs: [
        'A single mandala draws the eye to its centre, so hang it where you want a room to feel settled: above a bed, a low cabinet or a yoga mat. Golden Royal is the fullest, Crimson and Blue the most open, Mint and Coral the lightest.',
        'As a set, hang the three in one line with the golden one in the middle and leave 5 to 8 cm between them. At 18 × 18 inches the row is about 150 cm wide, which suits a three-seat sofa or a double bed.'] },
      { heading: 'What a mandala is', paragraphs: [
        'The Sanskrit word means circle. Mandalas have long been used in Hindu and Buddhist practice as a picture of order, built outwards from one still point. Ours are decorative designs in that spirit, not ritual diagrams.'] },
    ],
    questions: [
      { question: 'Are the three sold as one set?', answer: 'Each canvas is ordered on its own, so you can choose one, two or all three. Pick the same size and finish for each if they are to hang together.' },
    ],
    journal: ['choosing-the-right-canvas-size', 'styling-spiritual-art-in-modern-indian-homes', 'caring-for-canvas-paintings'],
    related: ['spiritual-wall-art', 'sacred-symbols', 'modern-wall-art'],
  },
  {
    slug: 'sacred-symbols', name: 'Sacred symbols', h1: 'Om, shankh, diya, lotus and swastik',
    seoTitle: 'Om, Shankh, Diya, Lotus and Swastik Canvas Art | Baga Bay',
    seoDescription: 'Five auspicious Hindu symbols in warm gold, painted as one family of square canvases, and a larger Om on lotus. For mandir walls and entrances.',
    intro: 'Five signs every Hindu home knows, painted in one family of gold and marigold. Hang one by the door or gather them near the mandir.',
    works: ['sacred-shankh-gold-canvas', 'pink-lotus-still-water-canvas', 'diya-golden-light-canvas', 'shubh-swastik-marigold-canvas', 'om-burnished-gold-canvas', 'golden-om-lotus-canvas'],
    cover: 'om-burnished-gold-canvas',
    sections: [
      { heading: 'What each one means', paragraphs: [
        'The shankh is blown at the start of a pooja and is one of the emblems of Vishnu. The lotus is the seat of Lakshmi. The diya is lit in the evening to welcome light into the house. The swastik is drawn at doors and on new account books for good beginnings. Om is the sound that opens a prayer.'] },
      { heading: 'Hanging them together', paragraphs: [
        'The five square canvases share the same warm ground, so they can hang in a row, or as a cross with the Om in the centre. Keep the gaps equal, about 5 cm. Traditional places are the entrance, the prayer room and the north-east side of the home.'] },
    ],
    questions: [
      { question: 'Do I have to order all five?', answer: 'No. Each is a canvas of its own. If you order several to hang together, choose the same size and finish for all of them.' },
      { question: 'Do they make a good Diwali or griha pravesh gift?', answer: 'Yes. The diya and the swastik are the usual choices for a new home, and the 18 × 18 inch size fits almost any wall.' },
    ],
    journal: ['styling-spiritual-art-in-modern-indian-homes', 'housewarming-gift-ideas-for-art-lovers', 'choosing-the-right-canvas-size'],
    related: ['god-paintings', 'housewarming-gifts', 'mandala-wall-art'],
  },
  {
    slug: 'couple-wall-art', name: 'Love and couples', h1: 'Wall art for couples',
    seoTitle: 'Couple Wall Art on Canvas, Set of Three | Baga Bay',
    seoDescription: 'Three soft pencil-style canvases of one Indian couple: a cycle ride, a hilltop sunset and a blossom tree. For bedrooms, weddings and anniversaries.',
    intro: 'One couple, three small moments: a ride through town, a sunset from a hilltop and a meeting under a blossom tree.',
    works: ['couple-cycle-ride-canvas', 'couple-hilltop-sunset-canvas', 'couple-pink-blossoms-canvas'],
    cover: 'couple-cycle-ride-canvas',
    sections: [
      { heading: 'A gift that is easy to live with', paragraphs: [
        'The drawings are light and friendly, with soft pencil texture and no writing on them, so they suit a wedding, an anniversary or a first home without feeling formal. If you do not know the couple’s walls, the 18 × 18 inch size is the safe choice.'] },
      { heading: 'Hanging the three together', paragraphs: [
        'They read best as a story from left to right: the cycle ride, the sunset, then the blossom tree. Above a double bed, three canvases of 18 × 18 inches with 5 cm between them come to about 147 cm.'] },
    ],
    questions: [
      { question: 'Can you put our names on it?', answer: 'Not at the moment. The canvases are printed as you see them on the page.' },
    ],
    journal: ['housewarming-gift-ideas-for-art-lovers', 'choosing-the-right-canvas-size', 'caring-for-canvas-paintings'],
    related: ['housewarming-gifts', 'modern-wall-art', 'animal-and-bird-paintings'],
  },
];

const MINIMUM = 3;
export const worksIn = (collection: Collection, products: Product[]): Product[] => collection.works.map(slug => products.find(p => p.slug === slug && p.status === 'active')).filter((p): p is Product => Boolean(p));
export const publishedCollections = (products: Product[]): Collection[] => COLLECTIONS.filter(c => worksIn(c, products).length >= MINIMUM);
export const collectionsWith = (product: Pick<Product, 'slug'>): Collection[] => COLLECTIONS.filter(c => c.works.includes(product.slug));
export const collectionPath = (slug: string) => '/collections/' + slug;
