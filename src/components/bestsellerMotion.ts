export const AUTO_DEGREES_PER_SECOND = -4;

export function normalizeAngle(angle: number): number {
  return ((angle % 360) + 360) % 360;
}

export function dragDegrees(pixels: number, viewportWidth: number): number {
  return pixels * (viewportWidth < 640 ? 0.25 : 0.16);
}

/** Time-based damping keeps release momentum consistent at 30, 60 and 120 Hz. */
export function advanceCylinder(angle: number, velocity: number, seconds: number, auto: boolean) {
  const target = auto ? AUTO_DEGREES_PER_SECOND : 0;
  const decay = Math.exp(-3.8 * seconds);
  return {
    angle: normalizeAngle(angle + target * seconds + (velocity - target) * (1 - decay) / 3.8),
    velocity: target + (velocity - target) * decay,
  };
}
