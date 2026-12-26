import { VILLA_NEEDS } from './villaNeeds';
import { VILLA_PATH } from './villaPath';

/** Made by tools/build_film.sh. Browsers keep these files for a year, so a changed film gets a new number, there and here. */
export const FILM = '/assets/film/villa-2-';
/** The film's own width in pixels, large and small. It is never shown wider than that. */
export const PIXELS = { large: 1920, small: 1280 };
/** The second of the film that the still picture of the room was taken from. */
export const ROOM = 25;

/**
 * Whether the film can go on from this second without stopping. `there` is how much of it has arrived, `speed` how much arrives every second,
 * both in seconds of its length. Lines have weak moments, so a little less than the measured speed is counted on.
 */
export function canGoOn(second: number, there: number, speed: number): boolean {
  return VILLA_NEEDS.every((need, i) => i * 2 <= second || there + speed * .85 * (i * 2 - second) >= need);
}

/** The middle (from the middle of the film to the right and down), the width and the height of the painting at a given second, in thousandths of the height of the film. */
export function paintingAt(second: number): [right: number, down: number, width: number, height: number] {
  const picture = Math.max(0, second * 24);
  // Between two shots nothing moves from one place to the other: the picture simply changes.
  const shot = VILLA_PATH[VILLA_PATH.filter(places => places[0][0] <= picture + .5).length - 1];
  const next = Math.min(shot.length - 1, Math.max(1, shot.filter(place => place[0] <= picture).length)), from = shot[next - 1], to = shot[next];
  const part = Math.max(0, Math.min(1, (picture - from[0]) / (to[0] - from[0])));
  const [, right, down, width, height] = from.map((value, i) => value + (to[i] - value) * part);
  return [right, down, width, height];
}
