/** Measures of the box a canvas is packed in. Pure maths, so it can be checked without a graphics card. */

/** Where something stands in the packing scene: pixels from the middle of the screen, up is positive; degrees; pixels per centimetre. */
export interface Placed { x: number; y: number; z: number; yaw: number; pitch: number; roll: number; scale: number }

/** Air between the canvas and the lining, the thickness of the boards and of the lid, the depth of the tray, cm. */
const AIR = 1.5, BOARD = 1, LID = 1.2, DEPTH = 7.4;
/** Half a stretched canvas, and what its frame may stand proud or reach behind it, cm. */
const HALF = .9525, BEHIND = .6;

/** A box for a canvas of this size, frame included, shown as large as the screen comfortably takes. */
export function boxFor(canvasWidth: number, canvasHeight: number, screenWidth: number, screenHeight: number) {
  const width = canvasWidth + 2 * (AIR + BOARD), height = canvasHeight + 2 * (AIR + BOARD), wide = screenWidth > screenHeight;
  // The open lid stands out to the left by about four fifths of the box, so the box itself takes no more than its share.
  const scale = Math.min(screenHeight * (wide ? .56 : .46) / height, screenWidth * (wide ? .3 : .56) / width);
  return {
    width, height, depth: DEPTH, board: BOARD, lid: LID, scale,
    /** Distance of the middle of the canvas from the middle of the box: lying on the bed, and clear in front of the open lid. */
    out: { bed: -DEPTH / 2 + BOARD + .1 + BEHIND + HALF, clear: DEPTH / 2 + Math.max(16, width * .34) },
  };
}
