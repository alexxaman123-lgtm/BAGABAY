import {
  AmbientLight, BufferAttribute, DataTexture, DirectionalLight, LinearFilter, LinearMipmapLinearFilter, Mesh, MeshLambertMaterial,
  MirroredRepeatWrapping, PerspectiveCamera, PlaneGeometry, RepeatWrapping, RGBAFormat, Scene, ShaderMaterial, SRGBColorSpace, Texture, Vector2, WebGLRenderer,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { Pose } from './flight';

/** 0.75 inch pinewood sides, from the product specification. */
export const CANVAS_DEPTH_CM = 1.905;
const CORNER_CM = .22;
const TEXTURES_KEPT = 8;

/* ---- Shared across every artwork: one renderer, one weave, one set of materials. ---- */
let renderer: WebGLRenderer | null = null;
const textures = new Map<string, Promise<Texture>>();

function sharedRenderer(): WebGLRenderer {
  if (!renderer) {
    renderer = new WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'high-performance' });
    renderer.setClearColor(0, 0);
  }
  return renderer;
}

export function loadArtwork(url: string): Promise<Texture> {
  const cached = textures.get(url);
  if (cached) { textures.delete(url); textures.set(url, cached); return cached; }
  const loading = (async () => {
    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.src = url;
    await image.decode();
    const texture = new Texture(image);
    texture.colorSpace = SRGBColorSpace;
    // The face shows the whole artwork. Past its border the picture mirrors, which is how the wrapped sides are printed.
    texture.wrapS = texture.wrapT = MirroredRepeatWrapping;
    texture.minFilter = LinearMipmapLinearFilter;
    texture.anisotropy = Math.min(8, sharedRenderer().capabilities.getMaxAnisotropy());
    texture.needsUpdate = true;
    sharedRenderer().initTexture(texture);
    return texture;
  })();
  textures.set(url, loading);
  loading.catch(() => textures.delete(url));
  for (const [key, old] of textures) {
    if (textures.size <= TEXTURES_KEPT) break;
    textures.delete(key);
    void old.then(texture => texture.dispose(), () => {});
  }
  return loading;
}

/** Plain-weave normal map, generated once. It reads as canvas up close and averages out further away. */
let weave: DataTexture | null = null;
function weaveTexture(): DataTexture {
  if (weave) return weave;
  const size = 64, threads = 4, data = new Uint8Array(size * size * 4);
  const height = (x: number, y: number) => {
    const u = ((x + size) % size) / size * threads, v = ((y + size) % size) / size * threads;
    const over = (Math.floor(u) + Math.floor(v)) % 2 === 0;
    const across = Math.sin(Math.PI * (u % 1)), along = Math.sin(Math.PI * (v % 1));
    return over ? across * (.55 + .45 * along) : along * (.55 + .45 * across);
  };
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const dx = height(x - 1, y) - height(x + 1, y), dy = height(x, y - 1) - height(x, y + 1), length = Math.hypot(dx, dy, 1), i = (y * size + x) * 4;
    data[i] = (dx / length * .5 + .5) * 255; data[i + 1] = (dy / length * .5 + .5) * 255; data[i + 2] = (1 / length * .5 + .5) * 255; data[i + 3] = 255;
  }
  weave = new DataTexture(data, size, size, RGBAFormat);
  weave.wrapS = weave.wrapT = RepeatWrapping;
  weave.magFilter = LinearFilter; weave.minFilter = LinearMipmapLinearFilter;
  weave.generateMipmaps = true; weave.needsUpdate = true;
  return weave;
}

/** A stretched canvas in centimetres, with softened corners and one continuous picture across the face and all four sides. */
function canvasGeometry(width: number, height: number): RoundedBoxGeometry {
  const geometry = new RoundedBoxGeometry(width, height, CANVAS_DEPTH_CM, 4, CORNER_CM);
  const position = geometry.attributes.position as BufferAttribute, uv = geometry.attributes.uv as BufferAttribute;
  const faces = position.count / 6; // +x, -x, +y, -y, +z, -z
  for (let i = 0; i < position.count; i++) {
    const face = Math.floor(i / faces), x = position.getX(i), y = position.getY(i), back = CANVAS_DEPTH_CM / 2 - position.getZ(i);
    uv.setXY(i,
      .5 + (face === 0 ? width / 2 + back : face === 1 ? -width / 2 - back : x) / width,
      .5 + (face === 2 ? height / 2 + back : face === 3 ? -height / 2 - back : y) / height);
  }
  return geometry;
}

const shadowMaterial = () => new ShaderMaterial({
  transparent: true, depthTest: false, depthWrite: false,
  uniforms: { extent: { value: new Vector2() }, centre: { value: new Vector2() }, blur: { value: 10 }, strength: { value: 0 } },
  vertexShader: 'varying vec2 point; void main() { vec4 world = modelMatrix * vec4(position, 1.); point = world.xy; gl_Position = projectionMatrix * viewMatrix * world; }',
  // Exact Gaussian blur of a rectangle, so the edge can go from crisp contact to a broad soft shadow without a texture.
  fragmentShader: `varying vec2 point; uniform vec2 extent; uniform vec2 centre; uniform float blur; uniform float strength;
    vec2 erf2(vec2 v) { vec2 s = sign(v), a = abs(v); v = 1. + (.278393 + (.230389 + .078108 * a * a) * a) * a; v *= v; return s - s / (v * v); }
    void main() {
      vec2 p = (point - centre) / (1.41421 * blur), h = extent / (1.41421 * blur);
      vec2 coverage = .5 * (erf2(p + h) - erf2(p - h));
      float grain = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5;
      gl_FragColor = vec4(.115, .078, .047, clamp(coverage.x * coverage.y * strength + grain / 255., 0., 1.));
    }`,
});

export class CanvasStage {
  private scene = new Scene();
  private camera = new PerspectiveCamera();
  private material = new MeshLambertMaterial({ transparent: true, /* drawn after the shadows, which are transparent too */ normalMap: weaveTexture(), normalScale: new Vector2(.22, .22) });
  private canvas: Mesh<RoundedBoxGeometry, MeshLambertMaterial>;
  private contact = new Mesh(new PlaneGeometry(1, 1), shadowMaterial());
  private cast = new Mesh(this.contact.geometry, shadowMaterial());
  private light = new DirectionalLight(0xfffaf2, 1);
  private size = { width: 1, height: 1 };
  private view = { width: 1, height: 1, distance: 1 };
  private pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
  private slow = { last: 0, total: 0, frames: 0 };
  private gl: WebGLRenderer;
  private lost: (event: Event) => void;

  constructor(private host: HTMLElement, texture: Texture, width: number, height: number, onLost: () => void) {
    this.gl = sharedRenderer();
    for (const shadow of [this.cast, this.contact]) { shadow.renderOrder = -1; shadow.frustumCulled = false; }
    this.material.map = texture;
    this.setWeave(width, height);
    this.canvas = new Mesh(canvasGeometry(width, height), this.material);
    this.size = { width, height };
    // Ambient + key light add up to 1 on a face square to the wall, so a mounted artwork shows its original colours.
    this.light.position.set(-.42, .62, 1);
    const facing = 1 / Math.hypot(.42, .62, 1), key = .46;
    this.light.intensity = Math.PI * key / facing;
    this.scene.add(new AmbientLight(0xffffff, Math.PI * (1 - key)), this.light, this.cast, this.contact, this.canvas);
    this.gl.domElement.className = 'gp-gl';
    this.gl.domElement.setAttribute('aria-hidden', 'true');
    this.lost = event => { event.preventDefault(); onLost(); };
    this.gl.domElement.addEventListener('webglcontextlost', this.lost);
    host.append(this.gl.domElement);
    this.resize();
  }

  resize() {
    const width = this.host.clientWidth, height = this.host.clientHeight;
    if (!width || !height) return;
    const distance = Math.max(width, height) * 1.35;
    this.view = { width, height, distance };
    this.camera.fov = 2 * Math.atan(height / 2 / distance) * 180 / Math.PI;
    this.camera.aspect = width / height;
    this.camera.near = distance * .1; this.camera.far = distance * 2;
    this.camera.position.z = distance; // one unit on the wall is one CSS pixel
    this.camera.updateProjectionMatrix();
    this.gl.setPixelRatio(this.pixelRatio);
    this.gl.setSize(width, height, false);
  }

  /** Re-cuts the canvas for another size. The depth of the frame stays 0.75 inch. */
  setSize(width: number, height: number) {
    if (Math.abs(width - this.size.width) < .01 && Math.abs(height - this.size.height) < .01) return;
    this.canvas.geometry.dispose();
    this.canvas.geometry = canvasGeometry(width, height);
    this.size = { width, height };
    this.setWeave(width, height);
  }

  /** The 4-thread tile covers 1.6 cm, so the weave keeps its real-world scale at every canvas size. */
  private setWeave(width: number, height: number) { this.material.normalMap!.repeat.set(width / 1.6, height / 1.6); }

  draw(pose: Pose, currentHeight = this.size.height) {
    const { width, height } = this.view, radians = Math.PI / 180;
    const resize = currentHeight / this.size.height, scale = pose.scale * resize;
    const yaw = pose.yaw * radians, pitch = pose.pitch * radians, thick = CANVAS_DEPTH_CM * pose.scale;
    const w = this.size.width * scale, h = this.size.height * scale;
    // Turning swings the edges back, so the canvas comes off the wall by as much as it needs to clear it.
    const gap = pose.lift + Math.abs(Math.sin(yaw)) * w / 2 + Math.abs(Math.sin(pitch)) * h / 2;
    const x = pose.x - width / 2, y = height / 2 - pose.y;
    this.canvas.position.set(x, y, gap + thick / 2);
    this.canvas.rotation.set(pitch, yaw, pose.roll * radians, 'YXZ');
    this.canvas.scale.set(scale, scale, pose.scale);
    const halfWidth = w / 2 * Math.abs(Math.cos(yaw)) + thick / 2 * Math.abs(Math.sin(yaw)), halfHeight = h / 2 * Math.abs(Math.cos(pitch)) + thick / 2 * Math.abs(Math.sin(pitch));
    const shade = (mesh: Mesh<PlaneGeometry, ShaderMaterial>, dx: number, dy: number, blur: number, strength: number) => {
      const own = mesh.material.uniforms;
      own.extent.value.set(halfWidth, halfHeight); own.centre.value.set(x + dx, y + dy); own.blur.value = blur; own.strength.value = strength * pose.shadow;
      mesh.position.set(x + dx, y + dy, 0);
      mesh.scale.set(halfWidth * 2 + blur * 7, halfHeight * 2 + blur * 7, 1);
      mesh.visible = own.strength.value > .004;
    };
    const height3d = gap + thick;
    shade(this.cast, height3d * .3, -height3d * .62, 5 + height3d * .5, .5 / (1 + height3d * .006));
    shade(this.contact, thick * .12, -thick * .2, 2 + thick * .16 + gap * .3, .5 / (1 + gap * .07));
    this.gl.render(this.scene, this.camera);
    this.adapt();
  }

  /** Drops the rendering resolution once if this device cannot hold a smooth rate at full resolution. */
  private adapt() {
    const now = performance.now(), delta = now - this.slow.last;
    this.slow.last = now;
    if (delta > 120) return; // a pause between movements, not a slow frame
    this.slow.total += delta; this.slow.frames += 1;
    if (this.slow.frames < 24) return;
    const average = this.slow.total / this.slow.frames;
    this.slow.total = this.slow.frames = 0;
    if (average > 26 && this.pixelRatio > 1) { this.pixelRatio = Math.max(1, this.pixelRatio * .65); this.resize(); }
  }

  /** Frees everything that belongs to this artwork; the renderer itself is kept for the next one. */
  dispose() {
    this.gl.domElement.removeEventListener('webglcontextlost', this.lost);
    if (this.gl.domElement.parentElement === this.host) this.gl.domElement.remove();
    this.canvas.geometry.dispose(); this.material.dispose();
    this.contact.geometry.dispose(); this.contact.material.dispose(); this.cast.material.dispose();
    this.light.dispose();
    if (this.gl.getContext().isContextLost()) { renderer = null; textures.clear(); weave = null; }
  }
}
