/** Finishes and frame sizes, without any 3D code, so pages can use them without loading the 3D engine. */
import type { FrameColour } from '../types/commerce';

export type Finish = 'stretched' | `${'box' | 'floater'}-${FrameColour}`;
export const finishOf = (frame: string, colour: FrameColour): Finish => frame === 'box' || frame === 'floater' ? `${frame}-${colour}` : 'stretched';

/**
 * Frame profiles, centimetres. `face` is the width seen from the front, `gap` the air between canvas and frame, `rise` how
 * far the front edge stands above the canvas, `back` how far the frame goes past the canvas behind it.
 * Box: measured on the owner's photograph of a finished white one (26 December 2026): a flat moulding 2 cm wide, its lip
 * just over the edge of the picture. Floater: usual measures, an L-shaped moulding with the canvas a little below its rim.
 */
export const PROFILE = {
  box: { face: 2.1, gap: -.2, rise: .35, back: .5 },
  floater: { face: 1.2, gap: .9, rise: .4, back: .5 },
} as const;
/** The face and the edge of each colour, for a frame drawn flat where there is no 3D. */
export const FLAT_FRAME: Record<FrameColour, { face: string; edge: string }> = { black: { face: '#1c1c1b', edge: '#3a3937' }, gold: { face: '#dcae4e', edge: '#a77d30' }, white: { face: '#f1f1ef', edge: '#cdcac4' } };
export const profileOf = (finish: Exclude<Finish, 'stretched'>) => PROFILE[finish.startsWith('box') ? 'box' : 'floater'];
/** How far the frame reaches past the canvas on each side, cm. */
export const frameMargin = (finish: Finish) => finish === 'stretched' ? 0 : profileOf(finish).face + profileOf(finish).gap;
