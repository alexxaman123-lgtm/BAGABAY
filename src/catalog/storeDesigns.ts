import type { CanvasFamily, Product, ZodiacCategory } from '../types/commerce';
import { makeCanvasVariants } from './canvasOptions';
import type { Editorial } from './editorial';

/**
 * The designs added from the Store Design Collection on 26 December 2026. Everything a design says about itself is in
 * one place here: the catalogue record, the product page and the search listing are built from the same entry.
 * Pictures come from tools/make_product_mockups.py. `page` is the page in the collection PDF.
 */
interface Design {
  key: string; page: string; family: CanvasFamily; category: ZodiacCategory;
  /** Name on cards and pages: at most four words and 28 characters. */
  name: string; path: string; subject: string; subtitle: string;
  text: string; seoTitle: string; seoDescription: string; alt: string; vastu?: string;
  /** A free-to-use picture the owner has cleared, not a design of the studio. */
  freeToUse?: true;
}

const CANVAS = [
  'Gallery-wrapped on 380 GSM canvas over solid pinewood, with the artwork carried around the sides, ready to hang in a choice of sizes.',
  'Gallery-wrapped 380 GSM stretched canvas, artwork wrapped around the pinewood edges, ready to hang in a choice of sizes.',
  'Gallery-wrapped on 380 GSM canvas, hand-stretched over pinewood, artwork carried round the edges, ready to hang.',
];

const NORTH_EAST_SHIVA = 'In Vastu tradition the north-east is often kept for prayer and meditation, and many homes place images of a meditating Shiva there.';
const KALI_CUSTOM = 'Devotees usually keep Kali in a prayer room rather than a bedroom, and customs differ between families. Follow the practice of your own home or temple.';
const OM_PLACE = 'Om is traditionally placed in the north-east or in the prayer room, at or above eye level.';

const DESIGNS: Design[] = [
  // Gods
  {
    key: 'hanuman-meditation-mandala', page: '43', family: 'portrait', category: 'God Artworks',
    name: 'Hanuman in Dhyana', path: 'hanuman-meditation-canvas-wall-art', subject: 'Lord Hanuman', subtitle: 'Strength at Rest, Light in His Hands',
    text: 'Hanuman sits in meditation on a carved stone seat, eyes closed, a warm light glowing between his palms. He wears a gold crown and white cloth edged in gold, and a fine mandala halo opens behind him. Most pictures show him in flight or in battle. Here you see the devotion his strength comes from. It suits a pooja room, a study or the quiet corner where you begin the day.',
    seoTitle: 'Hanuman Canvas Painting in Meditation | Baga Bay',
    seoDescription: 'Hanuman in meditation with light between his palms, before a golden mandala halo. A calm Hanuman canvas for pooja rooms and studies, ready to hang.',
    alt: 'Lord Hanuman seated in meditation in white and gold, light glowing between his palms, with a golden mandala halo',
    vastu: 'Many families place Hanuman in the prayer room, facing south. Customs differ, so follow the practice of your own home.',
  },
  {
    key: 'mahadev-blue-gold-storm', page: '27', family: 'portrait', category: 'God Artworks',
    name: 'Mahadev in Golden Storm', path: 'mahadev-blue-gold-canvas-wall-art', subject: 'Lord Shiva', subtitle: 'Deep Blue Shiva, Sweeping Gold',
    text: 'Lord Shiva sits in meditation, painted in dark blue, the crescent moon in his hair and three white lines across his forehead. His trident stands at his side while broad strokes of gold and navy swirl around him like wind. Two colours carry the whole painting, which gives it a more modern edge than our detailed Mahadev in Dhyana. It suits a pooja room, a study or a living room with dark furniture.',
    seoTitle: 'Shiva Canvas Painting in Blue and Gold | Baga Bay',
    seoDescription: 'Lord Shiva meditating in deep blue as strokes of gold swirl around his trident. A modern Mahadev canvas for pooja rooms and studies, ready to hang.',
    alt: 'Lord Shiva meditating in dark blue tones with a trident and crescent moon, surrounded by swirling gold and navy brushstrokes',
    vastu: NORTH_EAST_SHIVA,
  },
  {
    key: 'maa-kali-crimson-gold', page: '06', family: 'portrait', category: 'God Artworks',
    name: 'Maa Kali Shakti', path: 'maa-kali-canvas-wall-art', subject: 'Maa Kali', subtitle: 'Fierce Protection in Crimson and Gold',
    text: 'Maa Kali stands before a gold halo ringed with skulls, sword and trident raised in her many arms, her red tongue bright against dark skin. A garland of skulls hangs over crimson silk and heavy gold jewellery, on a ground of deep red and black. It is an intense painting, made for devotees who know her as the mother who destroys fear. Give it a prayer room or a wall of its own.',
    seoTitle: 'Maa Kali Canvas Painting for Prayer Room | Baga Bay',
    seoDescription: 'Maa Kali with sword and trident before a gold halo, in deep crimson and black. A powerful Kali canvas painting, gallery-wrapped and ready to hang.',
    alt: 'Goddess Kali with many arms, a sword, a trident and a garland of skulls, standing before a gold halo on a dark red ground',
    vastu: KALI_CUSTOM,
  },
  {
    key: 'maa-kali-madhubani', page: '51', family: 'portrait', category: 'God Artworks',
    name: 'Maa Kali in Madhubani', path: 'kali-madhubani-canvas-wall-art', subject: 'Maa Kali', subtitle: 'Folk Line, Lotus and Peacocks',
    text: 'Maa Kali in the manner of Madhubani: deep blue skin, red tongue, a garland of skulls and a halo of rays, all drawn in even black line on pale yellow. Lotus flowers, fish and stars fill the space around her, two peacocks stand at her feet, and a red patterned border frames the whole. Fierce in subject and decorative in style, it suits a prayer room or a wall of folk art.',
    seoTitle: 'Kali Madhubani Painting on Canvas | Baga Bay',
    seoDescription: 'Maa Kali in Madhubani style, deep blue on pale yellow, with lotuses, peacocks and a red border. A folk art canvas print for prayer rooms.',
    alt: 'Goddess Kali in Madhubani folk style, dark blue with a garland of skulls, surrounded by lotuses and peacocks inside a red border',
    vastu: KALI_CUSTOM,
  },

  // Divine art
  {
    key: 'crimson-blue-mandala', page: '44', family: 'square', category: 'Religious Artworks',
    name: 'Crimson and Blue Mandala', path: 'crimson-blue-mandala-canvas-wall-art', subject: 'Mandala', subtitle: 'Mandala Set, One of Three',
    text: 'An eight-petalled mandala in crimson, navy and pale blue, every line edged in gold, on a plain cream ground. The petals open ring by ring from a small blue centre, and eight lotus buds sit around the outside like lamps. It is the most open of our three mandalas, with clear space around the pattern, so it sits easily on a coloured wall. Hang it alone, or as a set of three with the Golden Royal and the Mint and Coral Mandala.',
    seoTitle: 'Mandala Canvas Wall Art, Crimson and Blue | Baga Bay',
    seoDescription: 'An eight-petalled mandala in crimson, navy and pale blue on cream, edged in gold. A square mandala canvas to hang alone or as a set of three.',
    alt: 'A mandala of crimson and blue petals with gold outlines on a cream background',
  },
  {
    key: 'golden-royal-mandala', page: '45', family: 'square', category: 'Religious Artworks',
    name: 'Golden Royal Mandala', path: 'golden-mandala-canvas-wall-art', subject: 'Mandala', subtitle: 'Mandala Set, Two of Three',
    text: 'Navy, crimson, violet and sky blue petals turn around a dark central flower, set in a wide ring of gold. The pattern runs past the edge of the canvas, which makes it the fullest and richest of our three mandalas, and the gold ground warms up under evening light. It suits a living room, a prayer room or a yoga space. Hang it alone, or between the crimson and the mint mandala as a set of three.',
    seoTitle: 'Golden Mandala Canvas Wall Art, Square | Baga Bay',
    seoDescription: 'Navy, crimson and violet petals around a dark flower, set in a ring of gold. A rich square mandala canvas for living rooms and prayer rooms.',
    alt: 'A dense mandala of navy, crimson, violet and sky blue petals inside a golden ring',
  },
  {
    key: 'mint-coral-mandala', page: '46', family: 'square', category: 'Religious Artworks',
    name: 'Mint and Coral Mandala', path: 'mint-coral-mandala-canvas-wall-art', subject: 'Mandala', subtitle: 'Mandala Set, Three of Three',
    text: 'Petals fade from coral to white to mint green, held by black borders with small dots of aqua, on a pale lemon ground. The soft gradients make it the lightest of our three mandalas, closer to a summer print than a temple ceiling. It suits a bedroom, a balcony room or a studio with white walls. Hang it alone or with the other two as a set of three.',
    seoTitle: 'Mint and Coral Mandala Canvas Wall Art | Baga Bay',
    seoDescription: 'Coral and mint petals with black dotted borders on pale lemon. A light, fresh mandala canvas for bedrooms and studios, alone or as a set of three.',
    alt: 'A mandala with coral and mint green petals and black dotted borders on a pale yellow background',
  },
  {
    key: 'sacred-shankh-gold', page: '47', family: 'square', category: 'Religious Artworks',
    name: 'Sacred Shankh', path: 'shankh-conch-canvas-wall-art', subject: 'Shankh', subtitle: 'Conch Shell in Gold Light',
    text: 'A white conch rests on a golden ground, its spiral open to the light and touched with mother-of-pearl. Faint temple outlines show in the paint behind it. The shankh is blown at the start of a pooja and is one of the emblems of Vishnu. A calm, warm picture for a mandir wall, an entrance or a dining room. It belongs to a set of five with the Lotus, the Diya, the Swastik and the Om.',
    seoTitle: 'Shankh Canvas Wall Art, Sacred Conch | Baga Bay',
    seoDescription: 'A white conch shell on a golden ground, faint temples behind it. A square shankh canvas for the mandir wall or entrance, ready to hang across India.',
    alt: 'A white conch shell with a pearly spiral resting on a golden painted ground with faint temple outlines',
    vastu: 'The shankh is traditionally kept in the prayer room, often in the north-east.',
  },
  {
    key: 'pink-lotus-still-water', page: '47', family: 'square', category: 'Religious Artworks',
    name: 'Lotus on Still Water', path: 'pink-lotus-canvas-wall-art', subject: 'Lotus', subtitle: 'Thick Paint, Soft Pink Petals',
    text: 'One pink lotus opens on dark water, painted in thick strokes of rose, coral and cream against rubbed gold. Rings spread across the surface and the reflection breaks into violet and brown below. The lotus is the seat of Lakshmi and an old sign of purity, and the picture works just as well simply as a flower. It suits a bedroom, a living room or a spa. Part of a set of five with the Shankh, the Diya, the Swastik and the Om.',
    seoTitle: 'Pink Lotus Canvas Wall Art, Square | Baga Bay',
    seoDescription: 'One pink lotus on dark water, in thick strokes of rose and coral over gold. A square lotus canvas for bedrooms, living rooms and spas, ready to hang.',
    alt: 'A large pink lotus in thick brushstrokes, opening on dark water against a golden background',
    vastu: 'The lotus is associated with Lakshmi. The north and north-east are the traditional choices.',
  },
  {
    key: 'diya-golden-light', page: '47', family: 'square', category: 'Religious Artworks',
    name: 'Diya in Golden Light', path: 'diya-canvas-wall-art', subject: 'Diya', subtitle: 'One Lamp, Evening Calm',
    text: 'A clay diya burns with a single tall flame. Around it the canvas is built from square strokes of cream, grey and gold, so the lamp is the one warm, dark shape in the picture. It holds the moment a lamp is lit in the evening, and it feels right beside a mandir, in an entrance or in a dining room. A thoughtful gift for Diwali or a griha pravesh. Part of a set of five with the Shankh, the Lotus, the Swastik and the Om.',
    seoTitle: 'Diya Canvas Wall Art, Oil Lamp in Gold | Baga Bay',
    seoDescription: 'A clay diya with one tall flame against cream and gold brushstrokes. A square canvas for the mandir, entrance or dining room, and a fine Diwali gift.',
    alt: 'A brown clay diya with a single bright flame, against square brushstrokes of cream and gold',
    vastu: 'Lamps are traditionally lit in the prayer room, often with the flame towards the east or north.',
  },
  {
    key: 'shubh-swastik-marigold', page: '47', family: 'square', category: 'Religious Artworks',
    name: 'Shubh Swastik', path: 'swastik-canvas-wall-art', subject: 'Swastik', subtitle: 'The Hindu Sign of Good Beginnings',
    text: 'The swastik in red and worn gold, with a dot in each quarter, on a ground of deep marigold. The arms curve at their tips like brushwork. In Hindu homes it marks doors, account books and new beginnings, and its name comes from the Sanskrit word for well-being. It suits an entrance, a mandir wall or an office, and makes a fitting gift for a griha pravesh or a new business. Part of a set of five with the Shankh, the Lotus, the Diya and the Om.',
    seoTitle: 'Swastik Canvas Wall Art for Home Entrance | Baga Bay',
    seoDescription: 'The Hindu swastik in red and worn gold on marigold, a dot in each quarter. A square canvas for entrances, mandirs and offices, ready to hang.',
    alt: 'The Hindu swastik in red and gold with four red dots on a marigold orange painted ground',
    vastu: 'The swastik is traditionally drawn at the main door or in the north-east, as a sign of good beginnings.',
  },
  {
    key: 'om-burnished-gold', page: '47', family: 'square', category: 'Religious Artworks',
    name: 'Om in Burnished Gold', path: 'om-canvas-wall-art', subject: 'Om', subtitle: 'Bronze Om on a Gold Ground',
    text: 'The Om in dark bronze on a ground of thick gold paint, its edges catching the light as if it were pressed into the surface. The texture is painted, the canvas itself is flat. Everything stays within one warm family of colour, so it sits well with wood, brass and cream walls. It suits a pooja room, a meditation corner or the wall above a console. Part of a set of five with the Shankh, the Lotus, the Diya and the Swastik.',
    seoTitle: 'Om Canvas Wall Art in Bronze and Gold | Baga Bay',
    seoDescription: 'A bronze Om on thick gold brushwork, warm and quiet. A square Om canvas for pooja rooms and meditation corners, gallery-wrapped and ready to hang.',
    alt: 'A bronze Om symbol on a textured golden painted background',
    vastu: OM_PLACE,
  },
  {
    key: 'golden-om-lotus', page: '33', family: 'portrait', category: 'Religious Artworks',
    name: 'Golden Om on Lotus', path: 'golden-om-lotus-canvas-wall-art', subject: 'Om', subtitle: 'Brushed Gold on Stitched Petals',
    text: 'A large Om in brushed gold lies across an open lotus. The petals look stitched from silk in ivory, amber and teal, with gold thread running through them, so the picture has the depth of embroidery. Metal and thread are part of the artwork, printed on flat canvas. The palette is warm and quiet, easy to place in a pooja room, above a low console or in a meditation corner.',
    seoTitle: 'Om Canvas Wall Art, Golden Om on Lotus | Baga Bay',
    seoDescription: 'A brushed-gold Om over an open lotus in ivory, amber and teal. An Om canvas for pooja rooms and meditation corners, gallery-wrapped, ready to hang.',
    alt: 'A golden Om symbol lying on a lotus of ivory, amber and teal petals with fine gold stitching',
    vastu: OM_PLACE,
  },
  {
    key: 'buddha-radiant-colour', page: '31', family: 'landscape', category: 'Religious Artworks',
    name: 'Buddha in Radiant Colour', path: 'colourful-buddha-canvas-wall-art', subject: 'Zen Meditation', subtitle: 'Halo of Light, Ribbons of Smoke',
    text: 'The Buddha\'s face fills the right of the canvas, eyes lowered, lit in blue on one side and warm gold on the other. A bright halo rings his head, ribbons of turquoise and magenta drift past, and a stick of incense burns on a small lotus in the corner. It has far more colour than our marble Buddha and still feels calm. A wide piece for a living room, a yoga studio or the wall above a bed.',
    seoTitle: 'Colourful Buddha Canvas Painting, Landscape | Baga Bay',
    seoDescription: 'Buddha with lowered eyes before a bright halo, in turquoise, magenta and gold. A wide, colourful Buddha canvas for living rooms and yoga studios.',
    alt: 'The face of the Buddha with closed eyes in blue and gold light, a glowing halo behind and ribbons of turquoise and magenta',
  },
  {
    key: 'meditation-colour-flow', page: '04', family: 'portrait', category: 'Religious Artworks',
    name: 'Meditation in Flow', path: 'meditation-colour-flow-canvas-wall-art', subject: 'Meditation', subtitle: 'Still Figure, Moving Colour',
    text: 'A dark figure sits in meditation, seen from behind, a broken ring of gold glowing around the head. Lines of light run down from the back and open into rivers of yellow, red, orange and turquoise that pool across the floor among a few glass spheres. All the stillness is at the top, all the movement below. It suits a yoga room, a meditation corner or a living room that can take strong colour.',
    seoTitle: 'Meditation Canvas Wall Art in Colour | Baga Bay',
    seoDescription: 'A seated figure with a gold halo, light running down into rivers of yellow, red and turquoise. A meditation canvas for yoga rooms and living rooms.',
    alt: 'A dark seated figure in meditation with a gold halo, rivers of yellow, red and turquoise paint flowing out below',
  },
  {
    key: 'airavata-seven-trunks', page: '41', family: 'portrait', category: 'Religious Artworks',
    name: 'Airavata of Seven Trunks', path: 'airavata-white-elephant-canvas-wall-art', subject: 'Airavata', subtitle: 'Indra\'s White Elephant, Sun and Moon',
    text: 'Airavata, the white elephant of Indra, lifts seven trunks into an orange and green sky. He wears a red cloth with a lotus, bells at his ankles and a small crown, and a gold sun and crescent moon hang on either side. In the old stories he rose from the churning of the ocean. Flat colour and fine gold line make it bright enough for an entrance, a pooja room or a child\'s room.',
    seoTitle: 'Airavata White Elephant Canvas Wall Art | Baga Bay',
    seoDescription: 'Airavata, the white elephant of Indra, with seven raised trunks between sun and moon. A bright devotional canvas for entrances and pooja rooms.',
    alt: 'Airavata, a white elephant with seven raised trunks and a red lotus cloth, between a gold sun and crescent moon on orange and green',
    vastu: 'Airavata carries Indra, the guardian of the east in Hindu tradition. Elephants are also often placed near an entrance.',
  },

  // Vastu and folk art, beside the horses and peacocks already in the catalogue
  {
    key: 'seven-horses-celestial-sea', page: '17', family: 'portrait', category: 'Astrological Artworks',
    name: 'Saptashva on Celestial Seas', path: 'seven-horses-celestial-sea-canvas-wall-art', subject: 'Vastu 7 Horses', subtitle: 'Seven Horses Beneath Violet and Gold',
    text: 'Seven white horses come straight out of the sea, one well ahead of the others, turquoise waves breaking around their legs. Above them a tower of cloud turns from gold to violet in the last light. It is the only upright canvas among our seven horses, made for walls too narrow for a landscape: beside a door, above a small console, at the end of a hallway.',
    seoTitle: 'Seven Horses Canvas, Vertical, Violet Sea | Baga Bay',
    seoDescription: 'Seven white horses rising from turquoise waves under a gold and violet sky. A vertical seven horses canvas for narrow walls, ready to hang across India.',
    alt: 'Seven white horses galloping through turquoise waves towards the viewer, under gold and violet clouds',
    vastu: 'Seven running horses are linked with progress in popular Vastu practice. South is named most often, with north and east close behind. Let them run into the room, not towards a door.',
  },
  {
    key: 'madhubani-peacock-garden', page: '11', family: 'portrait', category: 'Astrological Artworks',
    name: 'Madhubani Peacock Garden', path: 'madhubani-peacock-garden-canvas-wall-art', subject: 'Madhubani Art', subtitle: 'Mirrored Peacocks, Lotus and Fish',
    text: 'Two turquoise peacocks stand face to face over a red lotus, their long tails falling to the foot of the canvas in bands of teal, green and white flowers. Black fish swim along a curling vine on both sides, and round medallions close the corners. The drawing is mirrored left to right, in the manner of Madhubani, with plenty of white between the shapes. It suits a hallway, a dining room or a narrow wall.',
    seoTitle: 'Madhubani Peacock Garden Canvas Wall Art | Baga Bay',
    seoDescription: 'Two turquoise peacocks over a red lotus, with black fish and curling vines, in Madhubani style. An upright folk art canvas for halls and dining rooms.',
    alt: 'Two mirrored turquoise peacocks above a red lotus, with black fish, vines and flowers, in Madhubani folk style',
  },

  // Nature, modern art, and love
  {
    key: 'golden-koi-harmony', page: '02', family: 'portrait', category: 'Nature Artworks',
    name: 'Golden Koi Harmony', path: 'golden-koi-fish-canvas-wall-art', subject: 'Koi Fish', subtitle: 'Black and Gold Koi in a Slow Circle',
    text: 'Two fish circle each other on a black ground, one dark with gold-edged scales, the other pale gold, their long fins trailing like silk. Threads of golden water and a few clear bubbles close the circle around them. The black background makes the metal tones glow, so it works well under a warm spotlight, in a dining room, a home bar or above a dark console.',
    seoTitle: 'Golden Koi Fish Canvas Wall Art | Baga Bay',
    seoDescription: 'A black and a gold koi circling each other on a dark ground. A dramatic koi fish canvas for dining rooms and consoles, gallery-wrapped, ready to hang.',
    alt: 'A black koi with gold-edged scales and a pale gold koi circling each other on a black background with gold bubbles',
    vastu: 'In Feng Shui a pair of koi stands for harmony and abundance, and the north, the direction of water, is a common choice.',
  },
  {
    key: 'celestial-forest-stag', page: '07', family: 'portrait', category: 'Nature Artworks',
    name: 'Celestial Forest', path: 'forest-deer-canvas-wall-art', subject: 'Forest Deer', subtitle: 'Golden Stag With Blossoming Antlers',
    text: 'A golden stag stands on a forest path, its antlers grown into two branches heavy with white blossom. Small birds fly in and out of them, and a shaft of light falls through the misty blue-green trees behind. It has the calm of a storybook illustration, which is why it suits a child\'s room, a reading corner or a bedroom.',
    seoTitle: 'Forest Deer Canvas Wall Art, Golden Stag | Baga Bay',
    seoDescription: 'A golden stag with blossoming antlers in a misty blue-green forest, birds in the branches. A calm deer canvas for bedrooms and reading corners.',
    alt: 'A golden stag with antlers of white blossom and small birds, standing in a misty forest lit from above',
  },
  {
    key: 'abstract-essence-ink', page: '05', family: 'portrait', category: 'Modern Artworks',
    name: 'Abstract Essence', path: 'abstract-ink-face-canvas-wall-art', subject: 'Abstract Portrait', subtitle: 'Portrait in Black Ink and Marble',
    text: 'A face in profile, its hair streaming back and breaking into ink, smoke and marbled lines. Inside the shape are rings like wood grain, tiny stars and drifting currents, so the longer you look the more it turns into a landscape. Black, grey and cream only, which makes it easy to place in a modern living room, an office or a hallway.',
    seoTitle: 'Abstract Face Canvas Wall Art in Black Ink | Baga Bay',
    seoDescription: 'A profile dissolving into ink, smoke and marbled lines, in black, grey and cream. An abstract face canvas for modern homes and offices, ready to hang.',
    alt: 'A face in profile made of black and grey marbled ink, the hair streaming back, on a cream background',
  },
  {
    key: 'golden-peacock-peonies', page: '13', family: 'portrait', category: 'Nature Artworks',
    name: 'Golden Peacock', path: 'golden-peacock-canvas-wall-art', subject: 'Peacock', subtitle: 'Mayur Among Pink Peonies',
    text: 'A blue peacock stands on a curved branch against a golden yellow sky, its tail hanging in rows of green and gold eyes. A smaller bird sits below among pink peonies, white butterflies cross the air, and a full moon fills the upper corner. It is drawn in the spirit of old painted wallpaper: flat gold, fine outlines, flowers at every turn. A cheerful, formal piece for a dining room, an entrance or a wall beside dark wood.',
    seoTitle: 'Golden Peacock Canvas Wall Art with Peonies | Baga Bay',
    seoDescription: 'A blue peacock on a flowering branch against golden yellow, with pink peonies and butterflies. A bright peacock canvas for dining rooms and entrances.',
    alt: 'A blue and gold peacock on a curved branch with pink peonies and white butterflies, against a golden yellow sky with a full moon',
    vastu: 'The peacock carries Kartikeya and lends its feather to Krishna, and is a traditional sign of grace and good fortune in Indian homes.',
  },
  {
    key: 'moonlit-raven', page: '12', family: 'portrait', category: 'Nature Artworks',
    name: 'Moonlit Raven', path: 'moonlit-raven-canvas-wall-art', subject: 'Moonlight', subtitle: 'A Quiet Watcher at Full Moon',
    text: 'A single dark bird sits on a branch in front of a huge full moon. Around it the tree spreads in fine black lines with a few small red leaves, and behind it the forest fades into violet-grey shadow. The picture is nearly all night with one warm light in it, so it settles well in a bedroom, a library or a reading corner with low lamps.',
    seoTitle: 'Moonlit Raven Canvas Wall Art, Full Moon | Baga Bay',
    seoDescription: 'A lone bird on a branch before a full moon, in violet-grey night colours with touches of red. A moody canvas for bedrooms and libraries, ready to hang.',
    alt: 'A dark bird on a bare branch in front of a glowing full moon, with small red leaves and a violet-grey forest behind',
  },
  {
    key: 'modern-geometry-teal-ochre', page: '16', family: 'portrait', category: 'Modern Artworks',
    name: 'Modern Geometry', path: 'modern-geometric-abstract-canvas-wall-art', subject: 'Abstract Geometry', subtitle: 'Teal, Ochre and Black Curves',
    text: 'Broad black curves sweep across blocks of teal, ochre, cream, grey and white. The paint looks rubbed and layered, so up close the flat shapes have the grain of an old wall. It brings teal and mustard into a room at once, which makes the cushions easy to choose. Made for a living room, an office or a stairwell.',
    seoTitle: 'Modern Geometric Abstract Canvas Wall Art | Baga Bay',
    seoDescription: 'Black curves over blocks of teal, ochre, cream and grey. A modern geometric canvas for living rooms, offices and stairwells, ready to hang across India.',
    alt: 'Abstract canvas with thick black curves dividing blocks of teal, ochre, cream, grey and white',
  },
  {
    key: 'yin-yang-koi', page: '20', family: 'portrait', category: 'Nature Artworks',
    name: 'Yin-Yang Koi', path: 'yin-yang-koi-fish-canvas-wall-art', subject: 'Koi Fish', subtitle: 'Black and White Koi in Misty Hills',
    text: 'A white koi and a black koi turn around each other, their fins spread like veils and dusted with points of light. Behind them lies an ink-wash landscape of misty peaks, pines and still water, almost entirely in grey. Together the two fish suggest a yin-yang without spelling it out. A quiet choice for a bedroom, a spa or a study with pale walls.',
    seoTitle: 'Yin Yang Koi Fish Canvas Wall Art | Baga Bay',
    seoDescription: 'A white and a black koi circling over an ink-wash landscape of misty peaks. A calm yin-yang koi canvas for bedrooms and studies, ready to hang.',
    alt: 'A white koi and a black koi circling each other over a grey ink-wash landscape of misty mountains',
    vastu: 'Two koi turning around each other are a Feng Shui image of balance between opposites.',
  },
  {
    key: 'forest-elephant-dawn', page: '39', family: 'portrait', category: 'Nature Artworks',
    name: 'Elephant at Forest Dawn', path: 'forest-elephant-canvas-wall-art', subject: 'Vastu Elephant', subtitle: 'Grey Elephant Flecked With Gold',
    text: 'A grey elephant walks straight towards you along a riverbank, ears open, trunk curled at the tip. Fine gold runs over its brow and the edges of its ears, and a low orange sun lights the water behind it. The forest is painted in loose washes of green and grey. A strong upright picture for an entrance, a study or the end of a corridor.',
    seoTitle: 'Forest Elephant Canvas Wall Art, Gold Detail | Baga Bay',
    seoDescription: 'A grey elephant touched with gold walks out of a green forest at sunrise. An upright elephant canvas for entrances and studies, ready to hang.',
    alt: 'A grey elephant with gold flecks on its ears and trunk walking along a forest river at sunrise',
    vastu: 'Elephants are a long-standing sign of strength and good fortune in India and are often placed near an entrance.',
  },
  {
    key: 'bird-hibiscus-bloom', page: '22', family: 'portrait', category: 'Nature Artworks',
    name: 'Vihang in Bloom', path: 'bird-and-flowers-canvas-wall-art', subject: 'Birds and Flowers', subtitle: 'Blue-Winged Bird Among Hibiscus',
    text: 'A bird with a cream breast, a golden head and long blue wing feathers sits among hibiscus flowers in orange, wine red and pale blue. Light catches the edge of every feather, and the black background pushes the colours forward. Vihang is a Sanskrit word for bird. It suits a bedroom, a window corner or a gallery wall with other flower pictures.',
    seoTitle: 'Bird and Flowers Canvas Wall Art | Baga Bay',
    seoDescription: 'A blue-winged bird among orange, wine and pale blue hibiscus on black. A rich botanical canvas for bedrooms and gallery walls, ready to hang.',
    alt: 'A cream and golden bird with blue wings perched among orange, red and pale blue hibiscus flowers on a black background',
  },
  {
    key: 'ornate-elephant-swirls', page: '08', family: 'portrait', category: 'Nature Artworks',
    name: 'Ornate Elephant', path: 'ornate-elephant-canvas-wall-art', subject: 'Vastu Elephant', subtitle: 'Raised Trunk, Carved in Swirls',
    text: 'An elephant lifts its trunk high, its whole body covered in dark swirls like carved wood. Strings of pearls and gold chain cross the forehead, the tusk is inlaid with gold, and below runs a black band with a fine gold scroll. The background is pale plaster with hairline cracks, so the animal stands out like a sculpture. It suits an entrance, a study or a living room in natural tones.',
    seoTitle: 'Elephant Canvas Wall Art, Trunk Raised | Baga Bay',
    seoDescription: 'A carved-looking elephant with a raised trunk, pearls and gold on pale plaster. A sculptural elephant canvas for entrances and studies, ready to hang.',
    alt: 'An elephant with a raised trunk, its skin covered in dark carved swirls, wearing pearls and gold chains, on a cream background',
    vastu: 'An elephant with a raised trunk is a long-standing sign of good fortune in India and is often placed near an entrance.',
  },
  {
    key: 'crescent-blue-ink', page: '50', family: 'portrait', category: 'Modern Artworks',
    name: 'Crescent in Blue Ink', path: 'blue-abstract-moon-canvas-wall-art', subject: 'Abstract Cosmos', subtitle: 'Night Sky in Marbled Blue',
    text: 'Marbled blues burst outward like a flower, from ice white through cobalt to near black, and at the centre a small crescent moon hangs in a field of stars. The paint looks as if it were still moving. Some people see a night sky, others a wave or an eye. A strong single colour for a bedroom, an office or a white wall that needs one.',
    seoTitle: 'Blue Abstract Canvas Wall Art with Moon | Baga Bay',
    seoDescription: 'Marbled blues opening around a crescent moon and a field of stars. A blue abstract canvas for bedrooms and offices, gallery-wrapped, ready to hang.',
    alt: 'Abstract marbled blue and white paint bursting outward around a small crescent moon in a starry night sky',
  },
  {
    key: 'cosmic-balance-galaxy', page: '03', family: 'portrait', category: 'Modern Artworks',
    name: 'Cosmic Balance', path: 'cosmic-balance-abstract-canvas-wall-art', subject: 'Abstract Cosmos', subtitle: 'Falling Figures Beneath a Galaxy',
    text: 'A figure drifts backwards through space three times over, solid at the bottom and breaking into ragged edges as it rises, while a spiral galaxy turns overhead. It is drawn in black on warm cream, with a small black sun in the corner and a scatter of stars. Graphic and slightly dreamlike, it reads clearly from across a room. Good for a studio, a study or a teenager\'s bedroom.',
    seoTitle: 'Abstract Space Canvas Wall Art, Galaxy | Baga Bay',
    seoDescription: 'A drifting figure under a spiral galaxy, in black on warm cream. A graphic abstract canvas for studios, studies and bedrooms, ready to hang.',
    alt: 'Three black silhouettes of a falling figure beneath a spiral galaxy and a black sun, on a cream background',
  },
  {
    key: 'crimson-giraffe-turquoise', page: '25', family: 'portrait', category: 'Modern Artworks',
    name: 'Crimson Giraffe Reverie', path: 'red-giraffe-canvas-wall-art', subject: 'Wildlife', subtitle: 'Striped Giraffe on Turquoise',
    text: 'A giraffe wearing the stripes of a zebra, in deep red and white, stands against a turquoise sky. Pale branches with small leaves reach in from the edges like frost. The drawing is detailed and the idea is playful, so it suits a child\'s room, a studio or a white wall that needs one strong colour.',
    seoTitle: 'Red Giraffe Canvas Wall Art on Turquoise | Baga Bay',
    seoDescription: 'A red and white giraffe with zebra stripes among frosted branches, on bright turquoise. A playful canvas for children\'s rooms and studios.',
    alt: 'A giraffe with deep red and white zebra stripes against a turquoise sky with white leafy branches',
  },
  {
    key: 'stay-positive-spectrum', page: '18', family: 'portrait', category: 'Modern Artworks',
    name: 'Stay Positive Spectrum', path: 'stay-positive-rainbow-canvas-wall-art', subject: 'Typography', subtitle: 'Retro Rainbow With a Good Word',
    text: 'Bands of magenta, yellow, turquoise and orange pour down the canvas and fan out around two words in soft rounded letters: Stay Positive. The colours have the glow and grain of a seventies record sleeve, set against a black sky with tiny stars. It is loud on purpose, and at home in a teenager\'s room, a studio, a café or a home gym.',
    seoTitle: 'Stay Positive Rainbow Canvas Wall Art | Baga Bay',
    seoDescription: 'Retro rainbow bands pouring around the words Stay Positive. A bright motivational canvas for studios, gyms, cafés and teenage bedrooms, ready to hang.',
    alt: 'The words Stay Positive in rounded cream letters over glowing rainbow bands on a black starry ground',
  },
  {
    key: 'curious-goose-pop-art', page: '52', family: 'portrait', category: 'Modern Artworks',
    name: 'The Curious Goose', path: 'goose-pop-art-canvas-wall-art', subject: 'Wildlife', subtitle: 'Pop Art Portrait on Turquoise',
    text: 'A white goose with a bright orange beak looks past you with complete confidence, against a flat turquoise sky. Bold outlines, clean colour and a little pink in the feathers give it the look of a comic panel. It tends to make people smile. It suits a kitchen, a child\'s room, a café or a hallway that could use some humour.',
    seoTitle: 'Goose Pop Art Canvas Wall Art | Baga Bay',
    seoDescription: 'A white goose with an orange beak on bright turquoise, in bold pop art lines. A cheerful canvas for kitchens, cafés and children\'s rooms, ready to hang.',
    alt: 'Pop art portrait of a white goose with an orange beak against a bright turquoise background',
  },
  {
    key: 'white-elephant-sunrise', page: '21', family: 'landscape', category: 'Nature Artworks',
    name: 'White Elephant at Sunrise', path: 'white-elephant-canvas-wall-art', subject: 'Vastu Elephant', subtitle: 'Gold Light on a Forest Pool',
    text: 'A white elephant stands at the edge of a forest pool, the low sun breaking through the trees behind its head. The forest is built from ink washes in charcoal and deep green over a gold ground, and the light repeats in the water below. The white of the animal is almost untouched, which gives the picture its calm. A wide canvas for the wall above a sofa, a bed or a long sideboard.',
    seoTitle: 'White Elephant Canvas Wall Art, Forest Pool | Baga Bay',
    seoDescription: 'A white elephant beside a forest pool, low sun through gold and green trees. A calm landscape canvas for sofas and headboards, ready to hang.',
    alt: 'A white elephant standing at the edge of a forest pool with a low golden sun behind dark trees',
    vastu: 'The white elephant is a sign of good fortune and royalty in India, and recalls Airavata, the elephant of Indra. Elephants are often placed near an entrance.',
  },
  {
    key: 'royal-peacock-crown', page: '42', family: 'landscape', category: 'Nature Artworks',
    name: 'Royal Peacock Splendour', path: 'royal-peacock-canvas-wall-art', subject: 'Peacock', subtitle: 'Jewelled Crown and Open Feathers',
    text: 'A peacock looks straight out of the canvas, its blue neck rising into a crown of gold filigree and blue stones. The open tail fills everything behind it, eye after eye in green, violet and gold, with small points of light between the feathers. Rich, symmetrical and full of detail, it can hold a large wall alone. It suits a living room, a reception or a dining room with simple furniture.',
    seoTitle: 'Royal Peacock Canvas Wall Art, Landscape | Baga Bay',
    seoDescription: 'A blue peacock facing you in a jewelled gold crown, its tail filling the canvas in green, violet and gold. A grand landscape canvas, ready to hang.',
    alt: 'A blue peacock seen from the front with a jewelled gold crown and open tail feathers in green, violet and gold',
    vastu: 'The peacock feather belongs to Krishna, and the bird is a traditional sign of grace and good fortune in Indian homes.',
  },
  {
    key: 'couple-cycle-ride', page: '48', family: 'square', category: 'Love Artworks',
    name: 'Cycle Ride for Two', path: 'couple-bicycle-canvas-wall-art', subject: 'Love and Couples', subtitle: 'Love Set, One of Three',
    text: 'A young couple rides through a small town on one bicycle, she on the carrier in a coral and blue saree, he in a cream kurta, both smiling. Birds, tiled roofs and garden flowers fill the scene, all in soft pencil texture. A cheerful picture for a bedroom, a hallway or a first home, and a warm gift for a wedding or an anniversary. It belongs to a set of three with Sunset, Side by Side and Under Pink Blossoms.',
    seoTitle: 'Couple on Bicycle Canvas Wall Art | Baga Bay',
    seoDescription: 'An Indian couple riding one bicycle past tiled houses and garden flowers. A cheerful square canvas for bedrooms, weddings and anniversary gifts.',
    alt: 'Illustration of a smiling Indian couple in a saree and kurta riding one bicycle through a small town with flowers',
  },
  {
    key: 'couple-hilltop-sunset', page: '48', family: 'square', category: 'Love Artworks',
    name: 'Sunset, Side by Side', path: 'couple-sunset-canvas-wall-art', subject: 'Love and Couples', subtitle: 'Love Set, Two of Three',
    text: 'The same couple sits on a hilltop, her head on his shoulder, looking over blue hills and fields as the sun goes down. The sky moves from lemon to pink, with clouds resting in the valley below. It is the quietest of the three love pictures, seen from behind, so it is easy to imagine yourself in it. It suits a bedroom or a reading corner. Part of a set of three with Cycle Ride for Two and Under Pink Blossoms.',
    seoTitle: 'Couple at Sunset Canvas Wall Art | Baga Bay',
    seoDescription: 'A couple on a hilltop, her head on his shoulder, watching the sun set over blue hills. A tender square canvas for bedrooms and anniversary gifts.',
    alt: 'Illustration of a couple seen from behind, sitting on a hilltop and watching the sunset over blue hills and fields',
  },
  {
    key: 'couple-pink-blossoms', page: '48', family: 'square', category: 'Love Artworks',
    name: 'Under Pink Blossoms', path: 'romantic-couple-blossom-canvas-wall-art', subject: 'Love and Couples', subtitle: 'Love Set, Three of Three',
    text: 'She leans in with her hands behind her back, he smiles down at her, and pink petals drift past from the tree above. It is a small, playful moment, drawn in soft pencil texture under a pale blue sky. It suits a bedroom or a dressing corner and makes a sweet wedding gift. Part of a set of three with Cycle Ride for Two and Sunset, Side by Side.',
    seoTitle: 'Romantic Couple Canvas Wall Art, Blossoms | Baga Bay',
    seoDescription: 'A couple face to face under a pink blossom tree, petals drifting past. A sweet square canvas for bedrooms and wedding gifts, gallery-wrapped.',
    alt: 'Illustration of an Indian couple in a saree and kurta smiling at each other under a pink blossom tree',
  },


  // Free-to-use pictures, cleared by the owner. New entries go to the end: the closing sentence and the date follow the order.
  {
    key: 'king-and-knight-chess', page: '34', family: 'portrait', category: 'Modern Artworks', freeToUse: true,
    name: 'King and Knight', path: 'chess-board-canvas-wall-art', subject: 'Chess', subtitle: 'Mid-Game in Black and Ivory',
    text: 'A chess game caught in the middle, photographed at an angle so the board runs off every edge. The ivory king stands beside a black knight, sharp in the centre, while other pieces soften in front and behind. Black, white and ivory only, which suits a study, an office or a games room.',
    seoTitle: 'Chess Board Canvas Wall Art, Black & Ivory | Baga Bay',
    seoDescription: 'An ivory king and a black knight face off mid-game, seen close and at an angle. A graphic chess canvas for studies, offices and games rooms.',
    alt: 'A chess board seen at an angle, an ivory king beside a black knight with other pieces around them',
  },
  {
    key: 'pagoda-in-spring', page: '38', family: 'portrait', category: 'Nature Artworks', freeToUse: true,
    name: 'Pagoda in Spring', path: 'japanese-pagoda-canvas-wall-art', subject: 'Japanese Landscape', subtitle: 'Five Roofs, One Cedar, Blossom',
    text: 'A five-storey pagoda rises behind a tall cedar, its red beams and grey roofs drawn in clean outlines. Cherry blossom leans in from the right, yellow flowers cover the slope below, and the sky is a flat, soft green. It follows the manner of Japanese woodblock prints, with few colours and no hard shadows. It suits a study, a hallway or a calm bedroom.',
    seoTitle: 'Japanese Pagoda Canvas Wall Art | Baga Bay',
    seoDescription: 'A five-storey pagoda behind a tall cedar, with cherry blossom and yellow flowers, in woodblock style. A calm Japanese canvas for studies and hallways.',
    alt: 'A red five-storey Japanese pagoda behind a tall cedar with cherry blossom and yellow flowers, in woodblock print style',
  },
];

const slugOf = (design: Design) => design.key + '-canvas';

/** The owner has 20 × 30 made mostly by the canvas supplier, so for these designs it can be ordered without a Qikink code. */
function storeVariants(family: CanvasFamily): Product['variants'] {
  const variants = makeCanvasVariants(family), middle = variants['20x30'];
  return middle ? { ...variants, '20x30': { ...middle, fulfillmentProvider: 'supplier', inStock: true } } : variants;
}

export function createStoreDesigns(paperSpec: string): Product[] {
  return DESIGNS.map((design, i) => {
    const slug = slugOf(design);
    return {
      id: 'prod-' + slug,
      slug,
      title: design.name,
      subtitle: design.subtitle,
      zodiacSign: design.subject,
      category: design.category,
      description: design.text + ' ' + CANVAS[i % CANVAS.length],
      paperSpec,
      imageUrl: `/assets/designs/${slug}.webp`,
      studioAngleUrl: `/assets/mockups/${slug}-angle.webp`,
      studioCloseupUrl: `/assets/mockups/${slug}-closeup.webp`,
      roomMockupUrl: `/assets/mockups/${slug}-room1.webp`,
      roomMockup2Url: `/assets/mockups/${slug}-room2.webp`,
      isInHouseExclusive: !design.freeToUse,
      isFeatured: false,
      isBestSeller: false,
      isHotSelling: false,
      status: 'active',
      createdAt: new Date(Date.UTC(2026, 11, 26, 10, i)).toISOString(),
      canvasFamily: design.family,
      variants: storeVariants(design.family),
    };
  });
}

export const STORE_EDITORIAL: Record<string, Editorial> = Object.fromEntries(DESIGNS.map(design => [slugOf(design), {
  name: design.name, path: design.path, seoTitle: design.seoTitle, seoDescription: design.seoDescription, alt: design.alt,
  ...(design.vastu ? { vastu: design.vastu } : {}),
}]));
