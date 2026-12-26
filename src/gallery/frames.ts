import {
  BufferGeometry, Color, DataTexture, DataUtils, EquirectangularReflectionMapping, Float32BufferAttribute, Group, HalfFloatType, LinearFilter, LinearMipmapLinearFilter,
  LinearSRGBColorSpace, Mesh, MeshBasicMaterial, MeshStandardMaterial, PMREMGenerator, RepeatWrapping, RGBAFormat, Vector2, type Texture, type WebGLRenderer,
} from 'three';
import type { FrameColour } from '../types/commerce';
import { frameMargin, profileOf, type Finish } from './finish';
export type { Finish } from './finish';

/* ---- What the frames reflect ---- */

let environment: Texture | null = null;
/**
 * A photographer's studio for metal, worked out rather than photographed: a large window up on the left, tall bright
 * screens to either side and behind, a light ceiling, a warm floor. Metal shows nothing but its surroundings, so the dark
 * between the screens is brown: grey reflected in gold is olive.
 */
const SCREENS = [ // degrees: round from the viewer to the right, up from the horizon, half its width, half its height; then brightness
  [-50, 34, 22, 18, 2.3], [-66, 0, 7, 22, 1.2], [82, 12, 9, 20, 1.35], [-101, 6, 8, 24, 1.05], [117, 4, 8, 24, 1], [2, 13, 40, 13, .5], [180, 10, 30, 24, .7],
];
export function reflections(gl: WebGLRenderer): Texture {
  if (environment) return environment;
  const width = 256, height = 128, data = new Uint16Array(width * height * 4), half = DataUtils.toHalfFloat;
  const edge = (distance: number, reach: number) => 1 / (1 + Math.exp((Math.abs(distance) - reach) / 3.5));
  for (let row = 0; row < height; row++) for (let column = 0; column < width; column++) {
    const up = ((row + .5) / height - .5) * 180, round = 90 - ((column + .5) / width - .5) * 360; // three.js counts from the right-hand wall
    const room = .24 + .34 / (1 + Math.exp(-(up + 5) / 9)) + 1.1 / (1 + Math.exp(-(up - 62) / 6)), i = (row * width + column) * 4;
    let glow = 0;
    for (const [at, high, wide, tall, bright] of SCREENS) glow += bright * edge(((round - at + 540) % 360) - 180, wide) * edge(up - high, tall);
    data[i] = half(room * 1.14 + glow); data[i + 1] = half(room * .93 + glow * .97); data[i + 2] = half(room * .7 + glow * .9); data[i + 3] = half(1);
  }
  const source = new DataTexture(data, width, height, RGBAFormat, HalfFloatType);
  source.mapping = EquirectangularReflectionMapping; source.magFilter = source.minFilter = LinearFilter; source.needsUpdate = true;
  const pmrem = new PMREMGenerator(gl);
  environment = pmrem.fromEquirectangular(source).texture;
  pmrem.dispose(); source.dispose();
  return environment;
}

/** No moulding is perfectly flat. A slow swell along its length and a trace of grain, well under a degree, make the light travel over it. */
function relief(): DataTexture {
  const width = 512, height = 32, data = new Uint8Array(width * height * 4);
  let seed = 19; const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const swell = Array.from({ length: 14 }, (_, i) => ({ along: 2 + i, phase: random() * 2 * Math.PI, size: (.3 + random() * .7) / Math.sqrt(1 + i / 4) }));
  const grain = Float32Array.from({ length: width * height }, () => random() - .5);
  // Drawn out along the moulding, the way it leaves the machine.
  const fine = (x: number, y: number) => { let sum = 0; for (let k = -6; k <= 6; k++) sum += grain[((y + height) % height) * width + ((x + k + width) % width)]; return sum / 13; };
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    let tiltX = 0, tiltY = (fine(x, y - 1) - fine(x, y + 1)) * .012;
    for (const w of swell) { const slope = Math.cos(2 * Math.PI * w.along * x / width + w.phase) * w.size; tiltX += slope * .0075; tiltY += slope * .004; }
    const length = Math.hypot(tiltX, tiltY, 1), i = (y * width + x) * 4;
    data[i] = (tiltX / length * .5 + .5) * 255; data[i + 1] = (tiltY / length * .5 + .5) * 255; data[i + 2] = (1 / length * .5 + .5) * 255; data[i + 3] = 255;
  }
  const texture = new DataTexture(data, width, height, RGBAFormat);
  texture.wrapS = texture.wrapT = RepeatWrapping; texture.magFilter = LinearFilter; texture.minFilter = LinearMipmapLinearFilter;
  texture.anisotropy = 4; texture.generateMipmaps = true; texture.needsUpdate = true;
  return texture;
}

/* ---- What they are made of ---- */

/** Bright reflections run towards white, as they do for the eye and the camera. Simply cut off, those of gold turn lemon. */
export const softHighlights = (shader: { fragmentShader: string }) => {
  shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `float peak = max(outgoingLight.r, max(outgoingLight.g, outgoingLight.b));
    outgoingLight = mix(outgoingLight, vec3(peak), .45 * smoothstep(.9, 2.2, peak)) / max(1., peak);
    #include <opaque_fragment>`);
};
/** The colour gold gives to what it reflects. */
export const GOLD = new Color().setRGB(.96, .655, .13, LinearSRGBColorSpace);
let materials: { paint: Record<FrameColour, MeshStandardMaterial>; shade: MeshBasicMaterial; surface: DataTexture } | null = null;
function frameMaterials(gl: WebGLRenderer) {
  if (materials) return materials;
  const surface = relief();
  // Transparent only so that they are drawn after the shadows on the wall, which are transparent too. Drawn before them,
  // the shadow of the frame fell on the frame itself: gold hung brown on the wall and only shone once it lifted off.
  const shared = { vertexColors: true, transparent: true, envMap: reflections(gl), normalMap: surface };
  materials = {
    paint: {
      // Matt black: hardly any light comes back from the faces. Only the edges catch a little, see EDGE.
      black: new MeshStandardMaterial({ ...shared, color: 0x0f0f0f, roughness: .94, metalness: 0, envMapIntensity: .13, normalScale: new Vector2(.35, .35) }),
      // Gold is a metal: its colour is the colour of what it reflects.
      gold: new MeshStandardMaterial({ ...shared, color: GOLD, roughness: .27, metalness: 1, envMapIntensity: 1, normalScale: new Vector2(1, 1) }),
      // Satin white paint, as in the owner's photograph.
      white: new MeshStandardMaterial({ ...shared, color: 0xd9dadb, roughness: .46, metalness: 0, envMapIntensity: .32, normalScale: new Vector2(.35, .35) }),
    },
    // Everything that is only shadow: the bottom of the gap round a floating canvas, what a frame throws on its canvas, and the fine line where two lengths of moulding meet.
    shade: new MeshBasicMaterial({ color: 0x080503, vertexColors: true, transparent: true, depthWrite: false }),
    surface,
  };
  for (const paint of Object.values(materials.paint)) paint.onBeforeCompile = softHighlights;
  return materials;
}
export function forgetFrameMaterials() { materials?.surface.dispose(); materials = null; environment = null; }

/* ---- How they are built ---- */

/** A point on the cross-section of a moulding: `u` cm out from the edge of the canvas, `z` cm in front of its face, the way the surface faces there, and the share of the light it gets. */
interface Point { u: number; z: number; nu: number; nz: number; lit: number }
/** Top, right, bottom, left: the way each length of moulding faces. */
const SIDES = [[0, 1], [1, 0], [0, -1], [-1, 0]] as const;

/** Runs a cross-section round a canvas, mitred at the corners. The points go from the wall forward, across the face and back in. */
export function run(width: number, height: number, points: Point[], tone: (lit: number, side: number) => number[]): BufferGeometry {
  const position: number[] = [], normal: number[] = [], uv: number[] = [], color: number[] = [], index: number[] = [];
  SIDES.forEach(([ox, oy], side) => {
    const start = position.length / 3, out = (ox ? width : height) / 2, along = (ox ? height : width) / 2;
    let across = 0;
    points.forEach((point, i) => {
      if (i) across += Math.hypot(point.u - points[i - 1].u, point.z - points[i - 1].z);
      for (const end of [-1, 1]) {
        const far = out + point.u, length = end * (along + point.u);
        position.push(ox * far + oy * length, oy * far - ox * length, point.z);
        normal.push(ox * point.nu, oy * point.nu, point.nz);
        uv.push(length / 96 + side * .37, across / 6); // the surface repeats every 96 cm, longer than any side but one
        color.push(...tone(point.lit, side));
      }
      if (i) { const a = start + i * 2 - 2; index.push(a, a + 2, a + 3, a, a + 3, a + 1); }
    });
  });
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(position, 3)); geometry.setAttribute('normal', new Float32BufferAttribute(normal, 3)); geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  geometry.setAttribute('color', new Float32BufferAttribute(color, tone(1, 0).length)); geometry.setIndex(index);
  return geometry;
}

/** How much lighter a softened edge looks than the face beside it. Gold needs none: it reflects. */
const EDGE: Record<FrameColour, number> = { black: 6, gold: 1, white: 1.05 };
/** Up the outer side, over a softened edge, across a face that is very slightly domed, over the inner edge and down to `floor`. */
function moulding(outer: number, inner: number, back: number, top: number, floor: number, edge: number, dome: number, gleam: number, inside: (z: number) => number): Point[] {
  const points: Point[] = [], bend = dome * Math.PI / 180, middle = (outer + inner) / 2, half = (outer - inner) / 2 - edge * (1 - Math.sin(bend));
  const rise = bend ? half * Math.tan(bend / 2) : 0, centre = top - rise - edge * Math.cos(bend), catches = (i: number) => 1 + (gleam - 1) * Math.sin(Math.PI * i / 5);
  // The side is a little darker towards the wall.
  points.push({ u: outer, z: back, nu: 1, nz: 0, lit: .62 }, { u: outer, z: back + .9, nu: 1, nz: 0, lit: .92 });
  for (let i = 0; i <= 5; i++) { const turn = (Math.PI / 2 - bend) * i / 5; points.push({ u: outer - edge + edge * Math.cos(turn), z: centre + edge * Math.sin(turn), nu: Math.cos(turn), nz: Math.sin(turn), lit: catches(i) }); }
  if (bend) for (let i = 1; i < 8; i++) { const turn = bend * (1 - i / 4); points.push({ u: middle + half * Math.sin(turn) / Math.sin(bend), z: top - rise + half / Math.sin(bend) * (Math.cos(turn) - Math.cos(bend)), nu: Math.sin(turn), nz: Math.cos(turn), lit: 1 }); }
  for (let i = 0; i <= 5; i++) { const turn = Math.PI / 2 + bend + (Math.PI / 2 - bend) * i / 5; points.push({ u: inner + edge + edge * Math.cos(turn), z: centre + edge * Math.sin(turn), nu: Math.cos(turn), nz: Math.sin(turn), lit: catches(i) }); }
  for (let i = 1; i <= 6; i++) { const z = centre + (floor - centre) * i / 6; points.push({ u: inner, z, nu: -1, nz: 0, lit: inside(z) }); }
  return points;
}

interface Part { geometry: BufferGeometry; made: FrameColour | 'shade' }
/** Everything a frame consists of, measured from the face of the canvas. No graphics card needed. */
export function frameParts(width: number, height: number, depth: number, finish: Exclude<Finish, 'stretched'>): Part[] {
  const p = profileOf(finish), colour = finish.split('-')[1] as FrameColour, floats = finish.startsWith('floater'), parts: Part[] = [];
  const inner = p.gap, outer = p.gap + p.face, back = -depth - p.back, floor = floats ? -depth - .06 : 0;
  // Light has to come in past the canvas on one side and the frame on the other, so it fades with depth. Gold warms as it darkens, reflecting itself.
  const deep = (z: number) => { const down = Math.max(0, -z); return 1 - down / Math.hypot(down, p.gap || 1); };
  const tone = colour === 'gold' ? (lit: number) => [lit, lit ** 1.12, lit ** 1.35] : (lit: number) => [lit, lit, lit];
  const flat = (points: [number, number][], nu: number, nz: number, lit: number): Point[] => points.map(([u, z]) => ({ u, z, nu, nz, lit }));

  parts.push({ made: colour, geometry: run(width, height, moulding(outer, inner, back, p.rise, floor, floats ? .1 : .12, colour === 'gold' ? 8 : 2.5, EDGE[colour],
    floats ? z => .1 + .85 * deep(z) : z => .55 + .4 * Math.min(1, z / p.rise)), tone) });
  // The back, seen when the canvas is turned round. Gold is only laid where it shows.
  const behind = colour === 'gold' ? 'black' : colour, reach = floats ? -1.1 : .03;
  parts.push({ made: behind, geometry: run(width, height, flat([[reach, floats ? floor : -depth + .3], [reach, back]], -1, 0, .5), lit => [lit, lit, lit]) });
  parts.push({ made: behind, geometry: run(width, height, flat([[reach, back], [outer, back]], 0, -1, .7), lit => [lit, lit, lit]) });

  // Shadows. In a floater the bottom of the gap is dark and the sides of the canvas sink into it; in a box frame the lip shades the edge of the picture, most of all along the top.
  const veil = (weights: number[]) => (lit: number, side: number) => [1, 1, 1, lit * weights[side]];
  if (floats) {
    parts.push({ made: 'shade', geometry: run(width, height, flat([[inner, floor], [-1.1, floor]], 0, 1, 1), veil([1, 1, 1, 1])) });
    parts.push({ made: 'shade', geometry: run(width, height, [-depth, -1.3, -.8, -.4, -.12].map(z => ({ u: .012, z, nu: 1, nz: 0, lit: 1 - deep(z) })), veil([.92, .92, .92, .92])) });
  } else parts.push({ made: 'shade', geometry: run(width, height, ([[0, 1], [.05, .66], [.16, .34], [.4, .12], [.8, 0]] as const).map(([into, lit]) => ({ u: inner - into, z: .012, nu: 0, nz: 1, lit })), veil([.66, .42, .4, .56])) });
  parts.push({ made: 'shade', geometry: mitres(width, height, inner + .1, outer - .1, p.rise + .004, colour === 'white' ? .34 : .5) });
  return parts;
}

/** The hairline where two lengths of moulding meet, from the inner corner to the outer one. */
function mitres(width: number, height: number, near: number, far: number, z: number, strength: number): BufferGeometry {
  const position: number[] = [], color: number[] = [], index: number[] = [], line = .022;
  for (const sx of [1, -1]) for (const sy of [1, -1]) {
    const start = position.length / 3;
    for (const u of [near, far]) for (const [shift, dark] of [[-line, 0], [0, 1], [line, 0]]) { position.push(sx * (width / 2 + u + shift), sy * (height / 2 + u - shift), z); color.push(1, 1, 1, strength * dark); }
    for (const [a, b] of [[0, 1], [1, 2]]) index.push(...(sx * sy > 0 ? [a, b, b + 3, a, b + 3, a + 3] : [a, b + 3, b, a, a + 3, b + 3]).map(i => start + i));
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(position, 3)); geometry.setAttribute('color', new Float32BufferAttribute(color, 4)); geometry.setIndex(index);
  return geometry;
}

/** A frame around a canvas of the given size and depth, centred on it. */
export function makeFrame(gl: WebGLRenderer, width: number, height: number, depth: number, finish: Exclude<Finish, 'stretched'>) {
  const m = frameMaterials(gl), group = new Group(), parts = frameParts(width, height, depth, finish);
  for (const { geometry, made } of parts) { const mesh = new Mesh(geometry, made === 'shade' ? m.shade : m.paint[made]); if (made === 'shade') mesh.renderOrder = 1; group.add(mesh); }
  group.position.z = depth / 2;
  return { group, margin: frameMargin(finish), dispose: () => parts.forEach(part => part.geometry.dispose()) };
}
export type BuiltFrame = ReturnType<typeof makeFrame>;
