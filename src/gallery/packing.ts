import {
  AdditiveBlending, AmbientLight, BufferGeometry, CanvasTexture, DirectionalLight, Float32BufferAttribute, Group, LinearFilter, Mesh, MeshBasicMaterial, MeshStandardMaterial, PerspectiveCamera, PlaneGeometry,
  Quaternion, RepeatWrapping, Scene, SRGBColorSpace, Texture, Vector3, type BufferAttribute, type Object3D, type WebGLRenderer,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import gsap from 'gsap';
import { GOLD, reflections, run, softHighlights } from './frames';
import { boxFor, type Placed } from './packingPlan';

/** The canvas with its frame and the drawing surface, lent by the product's stage for as long as the packing takes. */
export interface Loan { gl: WebGLRenderer; piece: Group; width: number; height: number; margin: number; giveBack: () => void }

const RAD = Math.PI / 180;
const papering = (image: HTMLImageElement) => {
  const texture = new Texture(image);
  texture.colorSpace = SRGBColorSpace; texture.wrapS = texture.wrapT = RepeatWrapping; texture.anisotropy = 4; texture.needsUpdate = true;
  return texture;
};

/* ---- What the box is made of: the box of the opening film ---- */
interface Stuff { paper: MeshStandardMaterial; lining: MeshStandardMaterial; dark: MeshBasicMaterial; ground: MeshBasicMaterial; streak: Texture }
let readying: Promise<Stuff> | null = null, owner: WebGLRenderer | null = null, fetching: Promise<HTMLImageElement[]> | null = null;

/** The papers and the lettering, over the network and nothing else, so it can start while a canvas is still flying in. */
export function fetchPacking(): Promise<HTMLImageElement[]> {
  void document.fonts?.load('600 80px "Cormorant Garamond"').catch(() => []);
  fetching ??= Promise.all(['/assets/intro/box-paper.webp', '/assets/intro/box-lining.webp'].map(async url => { const image = new Image(); image.src = url; await image.decode(); return image; }));
  fetching.catch(() => { fetching = null; });
  return fetching;
}

/** Gets the graphics card ready while the page is quiet, so the box is there the moment it is wanted. */
export async function readyPacking(gl: WebGLRenderer): Promise<Stuff> {
  if (owner !== gl) { readying = null; owner = gl; }
  readying ??= (async () => {
    const [paper, lining] = (await fetchPacking()).map(papering);
    const envMap = reflections(gl);
    const soft = document.createElement('canvas'); soft.width = soft.height = 128;
    const pen = soft.getContext('2d')!, fade = pen.createRadialGradient(64, 64, 0, 64, 64, 64);
    fade.addColorStop(0, 'rgba(255,255,255,1)'); fade.addColorStop(.35, 'rgba(255,255,255,.55)'); fade.addColorStop(.7, 'rgba(255,255,255,.14)'); fade.addColorStop(1, 'rgba(255,255,255,0)');
    pen.fillStyle = fade; pen.fillRect(0, 0, 128, 128);
    // A window's light on satin paper: broad and soft, with a brighter heart.
    const beam = document.createElement('canvas'); beam.width = 256; beam.height = 4;
    const ray = beam.getContext('2d')!, run = ray.createLinearGradient(0, 0, 256, 0);
    for (const [at, light] of [[0, 0], [.3, .1], [.44, .42], [.5, 1], [.56, .42], [.7, .1], [1, 0]]) run.addColorStop(at, `rgb(${Math.round(255 * light)},${Math.round(236 * light)},${Math.round(214 * light)})`);
    ray.fillStyle = run; ray.fillRect(0, 0, 256, 4);
    const stuff: Stuff = {
      streak: new CanvasTexture(beam),
      paper: new MeshStandardMaterial({ map: paper, color: 0xf2dcd6, roughness: .66, metalness: 0, envMap, envMapIntensity: .5 }),
      lining: new MeshStandardMaterial({ map: lining, vertexColors: true, roughness: .95, metalness: 0, envMap, envMapIntensity: .12 }),
      dark: new MeshBasicMaterial({ color: 0x140a06, vertexColors: true, transparent: true, depthWrite: false }),
      ground: new MeshBasicMaterial({ color: 0x24140b, map: new CanvasTexture(soft), transparent: true, depthWrite: false }),
    };
    const trial = new PackingScene(gl, stuff, { width: 61, height: 91.4, margin: 0 }, 800, 600);
    try { gl.initTexture(paper); gl.initTexture(lining); await gl.compileAsync(trial.scene, trial.camera); } finally { trial.dispose(); }
    return stuff;
  })();
  readying.catch(() => { readying = null; }); // a dropped connection is tried again next time
  return readying;
}

/** Papers run on over the edges of a board, at the same scale on every side of it. */
function papered(width: number, height: number, depth: number, round: number): BufferGeometry {
  const geometry = new RoundedBoxGeometry(width, height, depth, 3, round), at = geometry.attributes.position as BufferAttribute, facing = geometry.attributes.normal as BufferAttribute, uv = geometry.attributes.uv as BufferAttribute;
  for (let i = 0; i < at.count; i++) {
    const x = Math.abs(facing.getX(i)), y = Math.abs(facing.getY(i)), z = Math.abs(facing.getZ(i));
    uv.setXY(i, (x > y && x > z ? at.getZ(i) : at.getX(i)) / 17, (y > x && y > z ? at.getZ(i) : at.getY(i)) / 17);
  }
  return geometry;
}

/** Gold foil pressed into the lid: the name and a fine border. */
function foil(width: number, height: number): CanvasTexture {
  const sheet = document.createElement('canvas'), W = 1024; sheet.width = W; sheet.height = Math.round(W * height / width);
  const pen = sheet.getContext('2d')!, H = sheet.height, inset = W * .062, size = W * .094, gap = size * .34;
  pen.fillStyle = '#000'; pen.fillRect(0, 0, W, H);
  pen.strokeStyle = '#fff'; pen.lineWidth = W * .0042; pen.strokeRect(inset, inset, W - inset * 2, H - inset * 2);
  pen.fillStyle = '#fff'; pen.font = `600 ${size}px "Cormorant Garamond", Georgia, serif`; pen.textBaseline = 'middle';
  const letters = [...'BAGABAY'], widths = letters.map(letter => pen.measureText(letter).width), whole = widths.reduce((sum, w) => sum + w, 0) + gap * (letters.length - 1);
  let x = (W - whole) / 2;
  letters.forEach((letter, i) => { pen.fillText(letter, x, H / 2); x += widths[i] + gap; });
  const texture = new CanvasTexture(sheet); texture.anisotropy = 8; texture.minFilter = LinearFilter; texture.generateMipmaps = false;
  return texture;
}

export class PackingScene {
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera();
  readonly box = new Group();
  private lid = new Group();
  private shade: Mesh<PlaneGeometry, MeshBasicMaterial>;
  private ground: Mesh<PlaneGeometry, MeshBasicMaterial>;
  private behind: Mesh<PlaneGeometry, MeshBasicMaterial>;
  private streak: Mesh<PlaneGeometry, MeshBasicMaterial>;
  private made: { dispose: () => void }[] = [];
  readonly size: ReturnType<typeof boxFor>;

  constructor(private gl: WebGLRenderer, m: Stuff, canvas: { width: number; height: number; margin: number }, width: number, height: number) {
    this.size = boxFor(canvas.width + canvas.margin * 2, canvas.height + canvas.margin * 2, width, height);
    const { width: W, height: H, depth: D, board: B, lid: L } = this.size, keep = <T extends { dispose: () => void }>(thing: T) => { this.made.push(thing); return thing; };
    const put = (parent: Object3D, geometry: BufferGeometry, material: MeshStandardMaterial | MeshBasicMaterial, x = 0, y = 0, z = 0) => { const mesh = new Mesh(keep(geometry), material); mesh.position.set(x, y, z); parent.add(mesh); return mesh; };
    // The tray: a back and four sides in paper, and a lining that darkens into its corners.
    put(this.box, papered(W, H, B, .2), m.paper, 0, 0, -D / 2 + B / 2);
    for (const side of [1, -1]) { put(this.box, papered(W, B, D, .2), m.paper, 0, side * (H - B) / 2, 0); put(this.box, papered(B, H - B * 1.2, D, .2), m.paper, side * (W - B) / 2, 0, 0); }
    const bed = keep(new PlaneGeometry(W - 2 * B, H - 2 * B, 14, 14)), at = bed.attributes.position as BufferAttribute, tone: number[] = [];
    for (let i = 0; i < at.count; i++) { const edge = Math.min((W - 2 * B) / 2 - Math.abs(at.getX(i)), (H - 2 * B) / 2 - Math.abs(at.getY(i))), lit = .74 - .46 * Math.exp(-edge / 4.5); tone.push(lit, lit * .97, lit * .92); }
    bed.setAttribute('color', new Float32BufferAttribute(tone, 3));
    const papers = bed.attributes.uv as BufferAttribute; for (let i = 0; i < papers.count; i++) papers.setXY(i, papers.getX(i) * W / 17, papers.getY(i) * H / 17);
    const floor = new Mesh(bed, m.lining); floor.position.z = -D / 2 + B + .02; this.box.add(floor);
    const wall = [D / 2 - .02, D / 4, 0, -D / 4, -D / 2 + B].map((z, i) => ({ u: -.02, z, nu: -1, nz: 0, lit: .96 - i * .13 }));
    this.box.add(new Mesh(keep(run(W - 2 * B, H - 2 * B, wall, (lit, side) => { const v = lit * [.72, .9, 1, .8][side]; return [v, v * .97, v * .92]; })), m.lining));
    // The lid turns on its left edge, like the cover of a book.
    this.lid.position.set(-W / 2, 0, D / 2);
    put(this.lid, papered(W + .3, H + .3, L, .24), m.paper, W / 2, 0, L / 2);
    const inside = put(this.lid, new PlaneGeometry(W - .7, H - .7), m.lining, W / 2, 0, -.02); inside.rotation.y = Math.PI;
    inside.geometry.setAttribute('color', new Float32BufferAttribute(Array(12).fill(.92), 3));
    const press = keep(foil(W, H));
    const gold = keep(new MeshStandardMaterial({ color: GOLD, metalness: 1, roughness: .25, envMap: reflections(gl), envMapIntensity: 1.15, alphaMap: press, transparent: true, depthWrite: false })); gold.onBeforeCompile = softHighlights;
    put(this.lid, new PlaneGeometry(W, H), gold, W / 2, 0, L + .02).renderOrder = 2;
    const across = keep(new PlaneGeometry(W - .5, H - .5)), slant = across.attributes.uv as BufferAttribute; for (let i = 0; i < slant.count; i++) slant.setX(i, slant.getX(i) + slant.getY(i) * .32);
    this.streak = new Mesh(across, keep(new MeshBasicMaterial({ map: keep(m.streak.clone()), blending: AdditiveBlending, transparent: true, opacity: .34, depthWrite: false }))); this.streak.renderOrder = 4; this.streak.position.set(W / 2, 0, L + .04); this.lid.add(this.streak);
    this.box.add(this.lid);
    // The lid's shadow travels over the canvas as it closes, starting at the hinge.
    const veil = keep(new PlaneGeometry(canvas.width + canvas.margin * 2, canvas.height + canvas.margin * 2)); veil.setAttribute('color', new Float32BufferAttribute([1, 1, 1, 1, 1, 1, 1, .55, 1, 1, 1, 1, 1, 1, 1, .55], 4));
    this.shade = new Mesh(veil, keep(m.dark.clone())); this.shade.renderOrder = 3; this.shade.position.z = 1.5;
    this.ground = new Mesh(keep(new PlaneGeometry(1, 1)), keep(m.ground.clone())); this.ground.renderOrder = -1;
    this.behind = new Mesh(this.ground.geometry, keep(m.ground.clone())); this.behind.renderOrder = -2;
    // The same light as on the wall, so the canvas does not change when it is lent.
    const key = new DirectionalLight(0xfffaf2, Math.PI * .46 * Math.hypot(.42, .62, 1)); key.position.set(-.42, .62, 1);
    this.scene.add(new AmbientLight(0xffffff, Math.PI * .54), key, this.behind, this.ground, this.box);
    this.view(width, height);
  }

  view(width: number, height: number) {
    const distance = Math.max(width, height) * 1.5;
    this.camera.fov = 2 * Math.atan(height / 2 / distance) / RAD; this.camera.aspect = width / height; this.camera.near = distance * .1; this.camera.far = distance * 2.6; this.camera.position.z = distance;
    this.camera.updateProjectionMatrix();
  }

  private from = { at: new Vector3(), turn: new Quaternion() };
  private into = { at: new Vector3(), turn: new Quaternion() };
  private swing = new Quaternion();
  private spare = new Group();
  private pose(target: Object3D, p: Placed) { target.position.set(p.x, p.y, p.z); target.rotation.set(p.pitch * RAD, p.yaw * RAD, p.roll * RAD, 'YXZ'); target.scale.setScalar(p.scale); }

  /** `held` 0 to 1 takes the canvas from where it hung into the box's own space, where it only moves straight in: `out` cm in front of the middle of the box. */
  draw(piece: Object3D, s: { canvas: Placed; box: Placed; held: number; out: number; lid: number; shade: number; ground: number; rise: number; streak: number }) {
    this.pose(this.box, s.box); this.lid.rotation.y = s.lid * RAD; this.box.updateMatrixWorld(true);
    this.pose(this.spare, s.canvas); this.from.at.copy(this.spare.position); this.from.turn.copy(this.spare.quaternion);
    this.into.at.set(0, 0, s.out).applyMatrix4(this.box.matrixWorld); this.into.turn.copy(this.box.quaternion);
    const swell = Math.sin(Math.PI * s.held);
    piece.position.lerpVectors(this.from.at, this.into.at, s.held); piece.position.z += swell * s.rise; piece.position.y += swell * s.rise * .16;
    piece.quaternion.slerpQuaternions(this.from.turn, this.into.turn, s.held).multiply(this.swing.setFromAxisAngle(UP, swell * -.34));
    piece.scale.setScalar(s.canvas.scale * (s.box.scale / s.canvas.scale) ** s.held);
    if (this.shade.parent !== piece) piece.add(this.shade);
    this.shade.material.opacity = s.shade; this.shade.visible = s.shade > .004;
    const { width, height } = this.size;
    this.ground.position.set(s.box.x, s.box.y - height / 2 * s.box.scale - width * s.box.scale * .02, -40); this.ground.scale.set(width * s.box.scale * 1.75, width * s.box.scale * .2, 1);
    this.ground.material.opacity = s.ground; this.ground.visible = s.ground > .004;
    this.behind.position.set(s.box.x + width * s.box.scale * .09, s.box.y - height * s.box.scale * .07, -70); this.behind.scale.set(width * s.box.scale * 1.75, height * s.box.scale * 1.6, 1);
    this.behind.material.opacity = s.ground * .5; this.behind.visible = this.ground.visible;
    this.streak.material.map!.offset.x = -s.streak; this.streak.visible = s.streak > -1.2 && s.streak < 1;
    this.gl.render(this.scene, this.camera);
  }

  dispose() { this.shade.removeFromParent(); this.made.forEach(thing => thing.dispose()); }
}
const UP = new Vector3(0, 1, 0);

export interface Packing { done: Promise<void>; hurry: () => void; stop: () => void }
/**
 * Packs the canvas: the page gives way to the bare wall, a box rises, the canvas slides in, the lid closes, and the box
 * shrinks into the bag. `sheet` is the blank wall that covers the page; `bag` finds the icon the box flies to.
 */
export async function pack(loan: Loan, sheet: HTMLElement, hung: Placed, bag: () => DOMRect | undefined, quick: boolean): Promise<Packing> {
  const m = await readyPacking(loan.gl), width = sheet.clientWidth, height = sheet.clientHeight, surface = loan.gl.domElement;
  const show = new PackingScene(loan.gl, m, loan, width, height), { scale, width: W, out } = show.size, below = -height / 2 - show.size.height * scale * .75;
  show.scene.add(loan.piece);
  sheet.append(surface);
  let ratio = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(4.2e6 / (width * height)));
  const fit = () => { loan.gl.setPixelRatio(ratio); loan.gl.setSize(width, height, false); };
  fit();
  const aside = W * scale * (width > height ? .3 : .16); // the open lid takes up room on the left, so the box stands a little to the right until it is shut
  const s = {
    canvas: { ...hung }, box: { x: aside, y: below, z: -140, yaw: -42, pitch: 15, roll: 0, scale }, held: 0, out: out.clear, lid: -144, shade: 0, ground: 0, rise: Math.min(width, height) * .2, fly: 0, wall: 0, streak: -1.3,
  };
  const goal = () => { const r = bag(); return r ? { x: r.left + r.width / 2 - width / 2, y: height / 2 - r.top - r.height / 2 } : { x: width / 2 - 40, y: height / 2 - 60 }; };
  const rest = { x: 0, y: 0, scale: 1 };
  let last = performance.now(), slow = 0, frames = 0;
  const draw = () => {
    sheet.style.setProperty('--blank', s.wall.toFixed(3));
    if (s.fly) { // a little below nought at first: the breath
      // Up and across in one bend, and small enough at the end to go into the bag.
      const to = goal(), f = s.fly, bend = { x: rest.x + (to.x - rest.x) * .12, y: to.y * .9 }, a = (1 - f) ** 2, b = 2 * (1 - f) * f, c = f * f;
      s.box.x = a * rest.x + b * bend.x + c * to.x; s.box.y = a * rest.y + b * bend.y + c * to.y; s.box.scale = rest.scale * (15 / (show.size.height * rest.scale)) ** Math.max(0, f);
    }
    show.draw(loan.piece, s);
    const now = performance.now(); if (now - last < 120) { slow += now - last; frames++; } last = now;
    if (frames === 14 && slow / frames > 26 && ratio > 1) { ratio = Math.max(1, ratio * .62); fit(); } // a slower phone gets fewer pixels, not fewer frames
  };
  let finish = () => {};
  const done = new Promise<void>(resolve => {
    let over = false;
    finish = () => { if (over) return; over = true; line.kill(); show.scene.remove(loan.piece); show.dispose(); loan.giveBack(); resolve(); };
  });
  draw();
  const line = gsap.timeline({ onUpdate: draw, onComplete: () => finish(), defaults: { ease: 'sine.inOut' } })
    // The page gives way to the bare wall, and the canvas comes off it.
    .to(s, { wall: 1, duration: .5, ease: 'power1.inOut' }, 0)
    .to(s, { held: 1, duration: 1.22, ease: 'power3.inOut' }, .08)
    // The box rises to meet it, open.
    .to(s.box, { y: 0, z: 0, duration: 1.12, ease: 'power3.out' }, .2)
    .to(s.box, { yaw: -25, pitch: 5, duration: 1.3, ease: 'power2.out' }, .2)
    .to(s, { ground: .58, duration: .7 }, .62)
    // In, and the lid after it.
    .to(s, { out: out.bed, duration: .68, ease: 'power2.inOut' }, 1.16)
    .to(s, { lid: 0, duration: .74, ease: 'power2.inOut' }, 1.64)
    .to(s, { shade: .72, duration: .5, ease: 'power1.in' }, 1.78)
    .to(s.box, { x: 0, yaw: 13, pitch: 2, duration: .98, ease: 'power2.inOut' }, 1.62)
    // Shut: it gives a little and comes back, and the light runs over the gold.
    .to(s.box, { scale: scale * .976, duration: .09, ease: 'power2.out' }, 2.36)
    .to(s.box, { scale, duration: .34, ease: 'back.out(2.4)' }, 2.45)
    .to(s, { streak: 1.02, duration: .78, ease: 'sine.inOut' }, 2.16)
    .call(() => { rest.x = s.box.x; rest.y = s.box.y; rest.scale = s.box.scale; }, undefined, 2.8)
    // Off to the bag, with a breath before it goes.
    .to(s, { fly: 1, duration: .74, ease: 'back.in(1.15)' }, 2.82)
    .to(s.box, { yaw: -30, pitch: -14, roll: -11, duration: .72, ease: 'power2.in' }, 2.84)
    .to(s, { ground: 0, duration: .26, ease: 'power1.in' }, 2.84);
  line.timeScale(quick ? 1.45 : 1);
  return { done, hurry: () => { line.timeScale(5); }, stop: () => finish() };
}
