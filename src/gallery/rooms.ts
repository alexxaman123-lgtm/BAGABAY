import { smooth, type Pose, type Region } from './flight';

/** A photographed room with an empty wall. Measurements are read off the photograph against furniture of ordinary size. */
export interface Room {
  kind: 'room'; id: string; label: string; alt: string;
  /** Photograph proportions and the real width it covers, cm. */
  ratio: number; width: number;
  /** Where art hangs: centre line, and the top of the furniture below it, as fractions of the photograph. */
  x: number; base: number;
  /** Space between the furniture and a 24 × 36 canvas, cm. */
  gap: number;
  /** Where a wide view is centred, when showing more of the room beats centring the canvas. */
  view?: number;
  /** Shows the floor under the furniture wherever there is room for it, instead of hanging the canvas at eye level. */
  floor?: boolean;
}
export interface View { kind: 'turn' | 'detail'; id: string; label: string }
export type Slide = Room | View;

const room = (id: string, label: string, alt: string, ratio: number, width: number, x: number, base: number, gap = 18): Room => ({ kind: 'room', id, label, alt, ratio, width, x, base, gap });
/** The wall of the home page: the plaster every canvas in the shop hangs on, here with its low oak bench. */
const HOME: Room = { ...room('home', 'Our wall', 'the plaster wall of the shop, above an oak bench', 1672 / 941, 437, .4975, .664, 20), floor: true };
const LINEN = room('linen', 'Living room', 'a bright living room, above a linen sofa', 1200 / 896, 331, .521, .642);
const OAK = room('oak', 'Minimal interior', 'a minimal interior, above a fluted oak sideboard', 1200 / 896, 319, .4975, .685);
const STILLNESS = room('stillness', 'Console wall', 'a quiet room with a low console, brass bowl and morning light', 1200 / 896, 379, .50, .755, 24);
const COURTYARD: Room = { ...room('courtyard', 'Dining room', 'an airy dining room with terracotta, jute and tall windows', 1376 / 768, 479, .5475, .672), view: .46 };
const CONSOLE = room('console', 'Console wall', 'a sunlit wall, above an oak console', 1672 / 941, 371, .497, .663);
const SLATE = room('slate', 'Living room', 'a contemporary living room with a charcoal wall and pale sofa', 1376 / 768, 440, .50, .63, 15);
const GARDEN = room('garden', 'Garden room', 'a garden room with a spotlit wall and a low wooden bench', 1376 / 768, 440, .51, .775, 24);
const TURN: View = { kind: 'turn', id: 'turn', label: 'Every side' };
const DETAIL: View = { kind: 'detail', id: 'detail', label: 'Texture and edge' };

/** A canvas is first seen on the wall it was hanging on. Then devotional work hangs in warm, Indian-leaning rooms; Zodiac, Vastu, nature and modern work in contemporary ones. */
const CONTEMPORARY = ['Astrological Artworks', 'Nature Artworks', 'Modern Artworks'];
export const slidesFor = (category: string): Slide[] => CONTEMPORARY.includes(category)
  ? [HOME, SLATE, OAK, TURN, CONSOLE, DETAIL, GARDEN]
  : [HOME, LINEN, OAK, TURN, STILLNESS, DETAIL, COURTYARD];

export const roomImage = (id: string, type: 'avif' | 'webp') => `/assets/rooms/${id}.${type}`;

export interface RoomView { image: { left: number; top: number; width: number; height: number }; pose: Pose }
const still = (x: number, y: number, scale: number): Pose => ({ x, y, scale, lift: 0, yaw: 0, pitch: 0, roll: 0, shadow: 1 });
/** Space kept clear for the header and for the gallery controls, px. */
export const INSET = { top: 104, bottom: 34 } as const;

/**
 * Hangs a canvas in a room. The scale depends only on the screen and the room, never on the canvas, so a larger size
 * really is larger. `reference` is the height of the 24 × 36 the room is composed around.
 */
export function hangIn(room: Room, stage: Region, height: number, reference: number): RoomView {
  const tall = stage.height / stage.width > 1.15, high = room.width / room.ratio;
  const scale = Math.max(stage.width / room.width, stage.height / high, stage.height / (tall ? 186 : 218));
  const image = { width: room.width * scale, height: high * scale };
  const table = room.base * high, centre = table - room.gap - reference / 2;
  const highest = INSET.top + (tall ? 26 : 10) + reference / 2 * scale, wanted = room.floor ? highest : Math.max(highest, stage.height * .43);
  const left = Math.min(0, Math.max(stage.width - image.width, stage.width / 2 - (tall ? room.x : room.view ?? room.x) * image.width));
  const top = Math.min(0, Math.max(stage.height - image.height, wanted - centre * scale));
  // A smaller canvas keeps most of the eye line and drops a little towards the furniture.
  const y = centre + Math.max(0, reference - height) * .22;
  return { image: { left, top, ...image }, pose: still(left + room.x * image.width, top + y * scale, scale) };
}

/** The largest the canvas is shown alone, so the artwork is never enlarged far past the pixels it has. */
const alone = (stage: Region, width: number, height: number, sourcePixels: number, density: number) =>
  Math.min(stage.width * .6 / width, (stage.height - INSET.top - INSET.bottom) * .78 / height, sourcePixels * 1.3 / density / Math.max(width, height));

/** The canvas alone, to be turned by hand. Edge-on its near side stands closest to the viewer and looks tallest, and even then it clears the words above it. */
export function turnView(stage: Region, width: number, height: number, sourcePixels: number, density: number): Pose {
  const top = stage.height < 600 ? 120 : 146, room = stage.height - 8 - top, lift = 60;
  const away = Math.max(stage.width, stage.height) * 1.5, reach = width / height + .06; // how far the near side comes forward, per unit of height
  const tallest = room * (away - lift) / (away + room * reach), scale = Math.min(alone(stage, width, height, sourcePixels, density), tallest / height);
  const nearer = away / (away - lift - height * scale * reach), middle = stage.height / 2;
  return { ...still(stage.width / 2, middle + (top + room / 2 - middle) / nearer, scale), yaw: -32, pitch: 5, lift, shadow: .5 };
}

/** Close to the upper left corner, turned to show the wrapped side. */
export function detailView(stage: Region, width: number, height: number, sourcePixels: number, density: number): Pose {
  const near = alone(stage, width, height, sourcePixels, density);
  const scale = Math.max(near * 1.25, Math.min(Math.max(stage.width * .95 / width, stage.height * .95 / height), near * 1.85));
  const yaw = 40, half = width / 2 * scale * Math.cos(yaw * Math.PI / 180);
  return { ...still(stage.width * .36 + half, INSET.top + stage.height * .13 + height / 2 * scale, scale), yaw, pitch: 9, lift: 70, shadow: .5 };
}

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
/**
 * The one canvas between two slides. `f` runs 0 to 1 with the swipe. At both ends it moves exactly with its wall, so it
 * reads as hanging there; in between it lifts off, turns, and waits for the next wall to arrive.
 */
export function between(from: Pose, to: Pose, f: number, width: number, side: 1 | -1, calm = false): Pose {
  const t = smooth(.1, .9, f), air = calm ? 0 : Math.sin(Math.PI * Math.min(1, Math.max(0, f))) ** 2;
  return {
    x: mix(from.x, to.x, t) - Math.sin(2 * Math.PI * f) * width / (2 * Math.PI),
    y: mix(from.y, to.y, t) - air * 10,
    scale: from.scale * (to.scale / from.scale) ** t,
    lift: mix(from.lift, to.lift, t) + air * Math.min(150, width * .2),
    yaw: mix(from.yaw, to.yaw, t) + side * 34 * air,
    pitch: mix(from.pitch, to.pitch, t) + 5 * air,
    roll: side * -1.6 * air,
    shadow: mix(from.shadow, to.shadow, t) * (1 - .6 * air),
  };
}
