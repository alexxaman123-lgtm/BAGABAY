export const AUTO_DEGREES_PER_SECOND = -7;

export function normalizeAngle(angle: number): number {
  return ((angle % 360) + 360) % 360;
}

export function dragDegrees(pixels: number, viewportWidth: number): number {
  return pixels * (viewportWidth < 640 ? 0.13 : 0.075);
}

/** A camera just outside a tilted drum exposes the curved band across the viewport. */
export function drumGeometry(width: number) {
  const radius = Math.max(1, width * 0.71);
  const rise = Math.min(width * 0.23, 210);
  return { radius, rise, perspective: radius * 2.25, tilt: Math.asin(rise / radius) * 180 / Math.PI };
}

/** Wrap a narrow piece of the texture onto the same cylinder as the artwork centre. */
export function stripPose(offset: number, radius: number) {
  const radians = offset / radius;
  return { x: radius * Math.sin(radians), z: radius * (Math.cos(radians) - 1), yaw: radians * 180 / Math.PI };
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
