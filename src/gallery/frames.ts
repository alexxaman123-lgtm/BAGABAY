import { BoxGeometry, CanvasTexture, Group, Mesh, MeshStandardMaterial, PlaneGeometry, PMREMGenerator, SRGBColorSpace, type Texture, type WebGLRenderer } from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

import { PROFILE, type Finish } from './finish';
export type { Finish } from './finish';

let environment: Texture | null = null;
/** A soft studio environment for the metal and lacquer to reflect, generated once. */
function reflections(gl: WebGLRenderer): Texture {
  if (!environment) { const pmrem = new PMREMGenerator(gl); environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture; pmrem.dispose(); }
  return environment;
}

/** Gold leaf over a brushed ground: warm bands along the moulding, painted once. Its colour is what the eye reads, so it is drawn, not left to reflections. */
function goldLeaf(): CanvasTexture {
  const sheet = document.createElement('canvas'); sheet.width = 512; sheet.height = 64;
  const pen = sheet.getContext('2d')!;
  const base = pen.createLinearGradient(0, 0, 0, 64);
  base.addColorStop(0, '#fbe3a6'); base.addColorStop(.35, '#e8bf6a'); base.addColorStop(.6, '#cf9f45'); base.addColorStop(1, '#f1cf82');
  pen.fillStyle = base; pen.fillRect(0, 0, 512, 64);
  let seed = 11; const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 140; i++) { pen.fillStyle = random() > .5 ? 'rgba(255,236,190,' + (.05 + random() * .12) + ')' : 'rgba(120,80,25,' + (.04 + random() * .1) + ')'; pen.fillRect(0, random() * 64, 512, .6 + random() * 1.4); }
  const texture = new CanvasTexture(sheet); texture.colorSpace = SRGBColorSpace; texture.anisotropy = 4;
  return texture;
}

let materials: Record<'black' | 'gold' | 'lining', MeshStandardMaterial> | null = null;
function frameMaterials(gl: WebGLRenderer) {
  if (materials) return materials;
  const env = reflections(gl);
  materials = {
    // Matte black lacquer: a faint sheen at grazing angles, nothing more.
    black: new MeshStandardMaterial({ color: 0x1a1716, roughness: 0.5, metalness: 0.1, envMap: env, envMapIntensity: 0.7 }),
    // Brushed gold leaf: warm, metallic, soft highlights rather than a mirror.
    // Drawn without reflections: reflected grey turned the leaf olive. The painted bands carry the shine instead.
    gold: (() => { const leaf = goldLeaf(); return new MeshStandardMaterial({ map: leaf, emissiveMap: leaf, emissive: 0xffffff, emissiveIntensity: 0.42, roughness: 0.4, metalness: 0 }); })(),
    // The floater's inner tray, seen through the gap.
    lining: new MeshStandardMaterial({ color: 0x0d0b0a, roughness: 0.9, metalness: 0, envMap: env, envMapIntensity: 0.15 }),
  };
  return materials;
}
export function forgetFrameMaterials() { materials?.gold.map?.dispose(); materials = null; environment = null; }

/** A frame around a canvas of the given size and depth, centred on it, its face flush with the canvas face. */
export function makeFrame(gl: WebGLRenderer, width: number, height: number, depth: number, finish: Exclude<Finish, 'stretched'>) {
  const kind = finish.startsWith('box') ? 'box' : 'floater', p = PROFILE[kind], m = frameMaterials(gl);
  const material = finish.endsWith('gold') ? m.gold : m.black;
  const group = new Group(), geometries: (BoxGeometry | PlaneGeometry)[] = [];
  const inner = { width: width + p.gap * 2, height: height + p.gap * 2 }, outer = { width: inner.width + p.face * 2, height: inner.height + p.face * 2 };
  const frameDepth = depth + p.back, front = depth / 2, centreZ = front - frameDepth / 2;
  const bar = (w: number, h: number, x: number, y: number) => {
    const geometry = new BoxGeometry(w, h, frameDepth);
    geometries.push(geometry);
    const mesh = new Mesh(geometry, material);
    mesh.position.set(x, y, centreZ);
    group.add(mesh);
  };
  bar(outer.width, p.face, 0, inner.height / 2 + p.face / 2);
  bar(outer.width, p.face, 0, -inner.height / 2 - p.face / 2);
  bar(p.face, inner.height, -inner.width / 2 - p.face / 2, 0);
  bar(p.face, inner.height, inner.width / 2 + p.face / 2, 0);
  if (kind === 'floater') {
    // The tray behind the gap, dark, so the gap reads as a shadow line.
    const tray = new PlaneGeometry(inner.width, inner.height);
    geometries.push(tray);
    const back = new Mesh(tray, m.lining);
    back.position.set(0, 0, front - frameDepth + 0.05);
    group.add(back);
  }
  return { group, margin: p.face + p.gap, dispose: () => geometries.forEach(g => g.dispose()) };
}
export type BuiltFrame = ReturnType<typeof makeFrame>;
