export const AUTO_DEGREES_PER_SECOND = -4;

export function normalizeAngle(angle: number): number {
  return ((angle % 360) + 360) % 360;
}

export function dragDegrees(pixels: number, viewportWidth: number): number {
  return pixels * (viewportWidth < 640 ? 0.13 : 0.075);
}

/** An elongated oval: the visible inner arc recedes at the middle of the page. */
export function ovalPose(angle: number, viewportWidth: number) {
  const radians = normalizeAngle(angle) * Math.PI / 180;
  const sin = Math.sin(radians), cos = Math.cos(radians);
  const radiusX = viewportWidth < 640 ? viewportWidth * 0.76 + 24 : viewportWidth * 0.59 + 90;
  const radiusZ = Math.min(250, Math.max(100, viewportWidth * 0.18));
  const rise = viewportWidth < 640 ? 38 : 62;
  const front = cos >= -0.00001;
  return {
    x: sin * radiusX,
    y: cos * rise,
    z: -cos * radiusZ,
    front,
  };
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
