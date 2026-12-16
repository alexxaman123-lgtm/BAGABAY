/**
 * Bestsellers oval. Positions are measured in canvases: `offset` 0 is the front,
 * +1 is the next canvas waiting on the right, -1 the one that has just passed left.
 */
export interface OvalGeometry {
  /** Half-width of the oval on screen, px. */
  reach: number;
  /** How far a canvas climbs as it recedes, px. */
  rise: number;
  /** Scale at the far ends of the front arc. */
  far: number;
  /** Higher values make the middle canvas stand further forward. */
  focus: number;
  perspective: number;
  /** Camera height above the front canvas's centre, px. Looking slightly down reveals the wrapped top edges. */
  camera: number;
}

/** Angle between neighbours. Offset ±3 sits at 81°, past the edge of the screen, where canvases wrap unseen. */
export const STEP_DEGREES = 27;

/** `unit` is the square root of a canvas's area on screen. */
export function ovalGeometry(width: number, unit = width * 0.24): OvalGeometry {
  const phone = width < 640;
  return {
    reach: width * (phone ? 0.68 : 0.56),
    rise: phone ? 58 : Math.min(width * 0.085, 120),
    far: phone ? 0.22 : 0.28,
    focus: phone ? 1.7 : 1.5,
    perspective: Math.max(520, width * 0.75),
    camera: unit * 1.6,
  };
}

export function wrapIndex(index: number, count: number): number {
  return ((index % count) + count) % count;
}

/** Shortest signed distance from the front, in the range [-count / 2, count / 2). */
export function wrapOffset(index: number, position: number, count: number): number {
  return wrapIndex(index - position + count / 2, count) - count / 2;
}

/** Screen position and scale of a canvas on the front arc, plus the 3D translation that produces them. */
export function ovalPose(offset: number, geometry: OvalGeometry) {
  const degrees = offset * STEP_DEGREES;
  const radians = degrees * Math.PI / 180;
  const visible = Math.abs(degrees) < 90;
  const depth = Math.max(0, Math.cos(radians));
  const scale = geometry.far + (1 - geometry.far) * depth ** geometry.focus;
  const x = geometry.reach * Math.sin(radians);
  const y = -geometry.rise * (1 - depth);
  return {
    visible, scale, x, y,
    translate: [x / scale, (y + geometry.camera) / scale - geometry.camera, geometry.perspective * (1 - 1 / scale)] as const,
    // A few degrees only: faces stay front-on while the wrapped edge nearest the middle shows.
    yaw: 6 * Math.sin(radians),
  };
}

/** Pixels dragged to canvases travelled: the front canvas stays under the pointer. */
export function dragDistance(pixels: number, width: number): number {
  const step = ovalGeometry(width).reach * Math.sin(STEP_DEGREES * Math.PI / 180);
  return -pixels / Math.max(1, step);
}

/** Where a released drag comes to rest: always on a canvas, at most two beyond the release point. */
export function settleTarget(position: number, velocity: number): number {
  return Math.round(position + Math.max(-2, Math.min(2, velocity * 0.22)));
}

/** Time-based easing, so the glide is the same at 30, 60 and 120 Hz. */
export function glide(position: number, target: number, seconds: number, rate: number): number {
  const next = target + (position - target) * Math.exp(-rate * seconds);
  return Math.abs(next - target) < 0.0008 ? target : next;
}
