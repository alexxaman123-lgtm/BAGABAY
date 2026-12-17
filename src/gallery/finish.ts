/** Finishes and frame sizes, without any 3D code, so pages can use them without loading the 3D engine. */
export type Finish = 'stretched' | 'box-black' | 'box-gold' | 'floater-black' | 'floater-gold';
export const FINISHES: Finish[] = ['stretched', 'box-black', 'box-gold', 'floater-black', 'floater-gold'];
export const finishOf = (frame: string, colour: string): Finish => frame === 'box' || frame === 'floater' ? (frame + '-' + (colour === 'gold' ? 'gold' : 'black')) as Finish : 'stretched';

/**
 * Frame profiles, centimetres. A box frame is a flat moulding flush with the canvas face. A floater is a slim L-shaped
 * moulding with a small shadow gap, so the canvas seems to float inside it. Typical of these frames, not a supplier drawing.
 */
export const PROFILE = {
  box: { face: 3.2, gap: 0, back: 0.6 },
  floater: { face: 1.5, gap: 1.0, back: 1.4 },
} as const;
/** How far the frame reaches past the canvas on each side, cm. */
export const frameMargin = (finish: Finish) => finish === 'stretched' ? 0 : PROFILE[finish.startsWith('box') ? 'box' : 'floater'].face + PROFILE[finish.startsWith('box') ? 'box' : 'floater'].gap;
