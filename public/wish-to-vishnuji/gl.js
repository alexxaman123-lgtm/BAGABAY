// The drawing surface and a few small helpers. No libraries: everything on this page is drawn by its own code.
"use strict";

const canvas = document.getElementById("stage");
const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: "high-performance" });
const DEEP = gl && (gl.getExtension("EXT_color_buffer_float") ? 2 : gl.getExtension("EXT_color_buffer_half_float") ? 1 : 0);          // light brighter than white: 2 yes, 1 yes with halves, 0 no
const PHONE = matchMedia("(pointer: coarse)").matches && Math.min(screen.width, screen.height) < 900, CALM = matchMedia("(prefers-reduced-motion: reduce)").matches;

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t, step = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => { const l = Math.hypot(...a) || 1; return a.map((x) => x / l); }, blend = (a, b, t) => a.map((x, i) => mix(x, b[i], t));
const dice = (s) => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };          // the same luck every time

const times = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };
const lens = (high, wide, near, far) => { const f = 1 / Math.tan(high / 2), n = near - far; return new Float32Array([f / wide, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) / n, -1, 0, 0, 2 * far * near / n, 0]); };
const lookAt = (eye, at, tilt = 0) => { const z = unit(add(eye, at, -1)), up = [Math.sin(tilt), Math.cos(tilt), 0], x = unit(cross(up, z)), y = cross(z, x); return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, eye), -dot(y, eye), -dot(z, eye), 1]); };
const inverse = (m) => { const o = new Float32Array(16), a = m, s = [a[0] * a[5] - a[1] * a[4], a[0] * a[6] - a[2] * a[4], a[0] * a[7] - a[3] * a[4], a[1] * a[6] - a[2] * a[5], a[1] * a[7] - a[3] * a[5], a[2] * a[7] - a[3] * a[6]], c = [a[8] * a[13] - a[9] * a[12], a[8] * a[14] - a[10] * a[12], a[8] * a[15] - a[11] * a[12], a[9] * a[14] - a[10] * a[13], a[9] * a[15] - a[11] * a[13], a[10] * a[15] - a[11] * a[14]], d = 1 / (s[0] * c[5] - s[1] * c[4] + s[2] * c[3] + s[3] * c[2] - s[4] * c[1] + s[5] * c[0]);
  o[0] = (a[5] * c[5] - a[6] * c[4] + a[7] * c[3]) * d; o[1] = (-a[1] * c[5] + a[2] * c[4] - a[3] * c[3]) * d; o[2] = (a[13] * s[5] - a[14] * s[4] + a[15] * s[3]) * d; o[3] = (-a[9] * s[5] + a[10] * s[4] - a[11] * s[3]) * d; o[4] = (-a[4] * c[5] + a[6] * c[2] - a[7] * c[1]) * d; o[5] = (a[0] * c[5] - a[2] * c[2] + a[3] * c[1]) * d; o[6] = (-a[12] * s[5] + a[14] * s[2] - a[15] * s[1]) * d; o[7] = (a[8] * s[5] - a[10] * s[2] + a[11] * s[1]) * d;
  o[8] = (a[4] * c[4] - a[5] * c[2] + a[7] * c[0]) * d; o[9] = (-a[0] * c[4] + a[1] * c[2] - a[3] * c[0]) * d; o[10] = (a[12] * s[4] - a[13] * s[2] + a[15] * s[0]) * d; o[11] = (-a[8] * s[4] + a[9] * s[2] - a[11] * s[0]) * d; o[12] = (-a[4] * c[3] + a[5] * c[1] - a[6] * c[0]) * d; o[13] = (a[0] * c[3] - a[1] * c[1] + a[2] * c[0]) * d; o[14] = (-a[12] * s[3] + a[13] * s[1] - a[14] * s[0]) * d; o[15] = (a[8] * s[3] - a[9] * s[1] + a[10] * s[0]) * d; return o; };

// ------------------------------ what every shader knows: camera, time, light -------------------------------
const FRAME = `layout(std140) uniform Frame { mat4 u_view, u_proj, u_both, u_back; vec4 u_eye, u_size, u_clock, u_hand, u_open, u_mood, u_rise; vec4 u_lamp[6], u_shine[6]; vec4 u_sea; };
// u_eye: camera, w lens in pixels per metre at one metre · u_size: picture in pixels, width / height, pixels per css pixel · u_clock: seconds, seconds of the arrival, breath, light of everything 0..1
// u_hand: pointer in space, strength · u_open: eyelids, gaze x, gaze y, smile · u_mood: cosmos 0..1, spread of the hoods, turn of the disc, close to the face 0..1 · u_rise: how deep he still is (metres), speed, water running off him, mist
// u_sea: how far the camera is under water 0..1, how awake the galaxy below is 0..1, direction from him to the camera (x, z)
// lamps (place, softness) and their dyes (colour, reach): 0 behind his head, 1 soft from the front, 2 out of the water, 3 the disc, 4 the heart of the lotus, 5 the hand of the visitor
#define PI 3.14159265
#define T u_clock.x
#define ARRIVAL u_clock.y
float hash(float n) { return fract(sin(n * 91.3458) * 47453.5453); }
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float hash(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
vec3 hash3(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
float noise(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x), mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
float ramp(float a, float b, float x) { x = clamp((x - a) / (b - a), 0., 1.); return x * x * (3. - 2. * x); }
vec2 ramp(vec2 a, vec2 b, vec2 x) { x = clamp((x - a) / (b - a), 0., 1.); return x * x * (3. - 2. * x); }
#define smoothstep ramp
mat2 spin(float a) { float s = sin(a), c = cos(a); return mat2(c, s, -s, c); }
`;
const HEAD = "#version 300 es\nprecision highp float; precision highp int; precision highp sampler3D;\n", WIDE = "out vec2 uv; void main() { uv = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.; gl_Position = vec4(uv * 2. - 1., 0., 1.); }";          // one large triangle covers the picture
const frame = { data: new Float32Array(16 * 4 + 4 * 20), buffer: gl && gl.createBuffer(), set(k, v) { this.data.set(v, this.at[k]); }, at: { view: 0, proj: 16, both: 32, back: 48, eye: 64, size: 68, clock: 72, hand: 76, open: 80, mood: 84, rise: 88, lamp: 92, dye: 116, sea: 140 }, send() { gl.bindBuffer(gl.UNIFORM_BUFFER, this.buffer); gl.bufferData(gl.UNIFORM_BUFFER, this.data, gl.DYNAMIC_DRAW); gl.bindBufferBase(gl.UNIFORM_BUFFER, 0, this.buffer); } };

const programs = [];
function build(name, vertex, fragment, slots = {}) {          // a pair of shaders; compiles in the background where the browser can
  const p = gl.createProgram(), made = [[gl.VERTEX_SHADER, HEAD + FRAME + vertex], [gl.FRAGMENT_SHADER, HEAD + FRAME + fragment]].map(([type, text]) => { const s = gl.createShader(type); gl.shaderSource(s, text); gl.compileShader(s); gl.attachShader(p, s); return s; });
  for (const [k, i] of Object.entries(slots)) gl.bindAttribLocation(p, i, k);
  gl.linkProgram(p); const it = { name, p, u: {}, checked: false }; programs.push(it);
  it.check = () => { if (it.checked) return it; it.checked = true;
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { const text = made.map((s) => gl.getShaderInfoLog(s)).join("\n") + gl.getProgramInfoLog(p); console.error("shader " + name + ": " + text); throw Error("shader " + name); }
    const b = gl.getUniformBlockIndex(p, "Frame"); if (b !== gl.INVALID_INDEX) gl.uniformBlockBinding(p, b, 0);
    for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i--;) { const a = gl.getActiveUniform(p, i), at = gl.getUniformLocation(p, a.name); if (at) it.u[a.name.replace("[0]", "")] = { at, type: a.type, many: a.size > 1 }; } return it; };
  return it;
}
const QUICK = gl && gl.getExtension("KHR_parallel_shader_compile"), allReady = () => programs.every((q) => q.checked || !QUICK || gl.getProgramParameter(q.p, QUICK.COMPLETION_STATUS_KHR));
let units = 0;
function use(it, values = {}) {                // turns a program on and hands it its values; textures get the next free place
  it.check(); gl.useProgram(it.p); units = 0;
  for (const k in values) { const u = it.u[k], v = values[k]; if (!u) continue;
    if (u.type === gl.SAMPLER_2D || u.type === gl.SAMPLER_3D || u.type === gl.SAMPLER_2D_ARRAY || u.type === gl.SAMPLER_CUBE) { const t = v.tex || v; gl.activeTexture(gl.TEXTURE0 + units); gl.bindTexture(u.type === gl.SAMPLER_3D ? gl.TEXTURE_3D : u.type === gl.SAMPLER_2D_ARRAY ? gl.TEXTURE_2D_ARRAY : u.type === gl.SAMPLER_CUBE ? gl.TEXTURE_CUBE_MAP : gl.TEXTURE_2D, t); gl.uniform1i(u.at, units++); }
    else if (u.type === gl.FLOAT) u.many ? gl.uniform1fv(u.at, v) : gl.uniform1f(u.at, v); else if (u.type === gl.INT || u.type === gl.BOOL) gl.uniform1i(u.at, v);
    else if (u.type === gl.FLOAT_VEC2) gl.uniform2fv(u.at, v); else if (u.type === gl.FLOAT_VEC3) gl.uniform3fv(u.at, v); else if (u.type === gl.FLOAT_VEC4) gl.uniform4fv(u.at, v); else if (u.type === gl.FLOAT_MAT3) gl.uniformMatrix3fv(u.at, false, v); else if (u.type === gl.FLOAT_MAT4) gl.uniformMatrix4fv(u.at, false, v); }
  return it;
}
const KIND = () => ({ deep: DEEP ? [gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT] : [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE], light: DEEP === 2 ? [gl.R11F_G11F_B10F, gl.RGB, gl.HALF_FLOAT] : DEEP ? [gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT] : [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE], two: [gl.RG16F, gl.RG, gl.HALF_FLOAT], one: [gl.R16F, gl.RED, gl.HALF_FLOAT], plain: [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE] });
function texture(w, h, [inside, format, type], soft = true, wrap = gl.CLAMP_TO_EDGE, data = null) { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, inside, w, h, 0, format, type, data); const f = soft ? gl.LINEAR : gl.NEAREST; for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, f], [gl.TEXTURE_MAG_FILTER, f], [gl.TEXTURE_WRAP_S, wrap], [gl.TEXTURE_WRAP_T, wrap]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t; }
function target(w, h, kind = "deep", { depth = false, soft = true, wrap } = {}) {          // a picture to draw into, if wanted with depth that can be read later
  w = Math.max(1, Math.round(w)); h = Math.max(1, Math.round(h)); const it = { w, h, tex: texture(w, h, KIND()[kind], soft, wrap || gl.CLAMP_TO_EDGE), box: gl.createFramebuffer(), depth: null }; gl.bindFramebuffer(gl.FRAMEBUFFER, it.box); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, it.tex, 0);
  if (depth) { it.depth = texture(w, h, [gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT], false); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, it.depth, 0); }
  it.ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE; it.free = () => { gl.deleteTexture(it.tex); if (it.depth) gl.deleteTexture(it.depth); gl.deleteFramebuffer(it.box); }; return it;
}
const into = (t, clear) => { gl.bindFramebuffer(gl.FRAMEBUFFER, t ? t.box : null); gl.viewport(0, 0, t ? t.w : canvas.width, t ? t.h : canvas.height); if (clear) { gl.depthMask(true); gl.clearColor(...clear); gl.clear(gl.COLOR_BUFFER_BIT | (t && t.depth ? gl.DEPTH_BUFFER_BIT : 0)); } };
const nothing = gl && gl.createVertexArray(), cover = (it, values, where) => { if (where !== undefined) into(where); use(it, values); gl.bindVertexArray(nothing); gl.drawArrays(gl.TRIANGLES, 0, 3); };
const mixing = (how) => { how ? gl.enable(gl.BLEND) : gl.disable(gl.BLEND); how === "add" ? gl.blendFunc(gl.ONE, gl.ONE) : gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); };          // colours arrive already multiplied by their cover

// ------------------------------ files -----------------------------------
async function unpack(packed) {                // opens a gzip file by hand, for older phones whose browser cannot do it
  const from = new Uint8Array(packed), out = new Uint8Array(new DataView(packed).getUint32(packed.byteLength - 4, true)), ORDER = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15]; let at = 10, hold = 0, bits = 0, n = 0;
  const take = (k) => { while (bits < k) { hold |= from[at++] << bits; bits += 8; } const v = hold & ((1 << k) - 1); hold >>>= k; bits -= k; return v; };
  const tree = (sizes) => { const count = new Uint16Array(16), first = new Uint16Array(17), list = new Uint16Array(sizes.length); for (const s of sizes) if (s) count[s]++; for (let i = 1; i < 16; i++) first[i + 1] = first[i] + count[i]; sizes.forEach((s, i) => { if (s) list[first[s]++] = i; }); return { count, list }; };
  const next = ({ count, list }) => { for (let k = 1, code = 0, first = 0, i = 0; k < 16; k++) { if (!bits) { hold = from[at++]; bits = 8; } code |= hold & 1; hold >>>= 1; bits--; const c = count[k]; if (code - c < first) return list[i + code - first]; i += c; first = first + c << 1; code <<= 1; } throw Error("damaged file"); };
  for (let last = 0; !last;) {
    last = take(1); const how = take(2);
    if (!how) { hold = bits = 0; const k = from[at] | from[at + 1] << 8; at += 4; out.set(from.subarray(at, at + k), n); n += k; at += k; continue; }
    let signs = new Uint8Array(288).fill(8).fill(9, 144, 256).fill(7, 256, 280), ways = new Uint8Array(30).fill(5);
    if (how === 2) { const a = take(5) + 257, b = take(5) + 1, c = take(4) + 4, s = new Uint8Array(19), all = new Uint8Array(a + b); for (let i = 0; i < c; i++) s[ORDER[i]] = take(3); const small = tree(s);
      for (let i = 0; i < a + b;) { const q = next(small); if (q < 16) { all[i++] = q; continue; } const v = q === 16 ? all[i - 1] : 0, k = q === 16 ? 3 + take(2) : q === 17 ? 3 + take(3) : 11 + take(7); all.fill(v, i, i + k); i += k; } signs = all.slice(0, a); ways = all.slice(a); }
    const text = tree(signs), far = tree(ways);
    for (let q; (q = next(text)) !== 256;) { if (q < 256) { out[n++] = q; continue; } q -= 257; let k = q < 8 ? 3 + q : q === 28 ? 258 : 3 + ((4 + (q & 3)) << (q >> 2) - 1) + take((q >> 2) - 1); const w = next(far), back = w < 4 ? 1 + w : 1 + ((2 + (w & 1)) << (w >> 1) - 1) + take((w >> 1) - 1); for (; k--; n++) out[n] = out[n - back]; }
    await new Promise((ok) => setTimeout(ok));
  }
  return out.buffer;
}
const once = async (file) => { const r = await fetch(file); if (!r.ok) throw Error(file + " " + r.status); return "DecompressionStream" in window ? new Response(r.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer() : unpack(await r.arrayBuffer()); };
const bring = (file) => once(file).catch(() => new Promise((ok) => setTimeout(ok, 1500)).then(() => once(file)));          // a second try, if the connection breaks
const rest = () => new Promise((ok) => setTimeout(ok));          // lets the picture go on while something large is prepared

const letters = { tex: null, load: () => new Promise((ok, no) => { const i = new Image(); i.onload = () => { letters.tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, letters.tex); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, i); gl.generateMipmap(gl.TEXTURE_2D); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); ok(); }; i.onerror = no; i.src = "letters.png"; }) };
const LETTER = `uniform sampler2D u_letters;                       // 0 and 1: Om · 2..11: the syllables of the mantra · 12: Shri · 13 star, 14 petal, 15 spark
float ink(vec2 q, float which, float px) { vec2 c = vec2(mod(which, 8.), floor(which / 8.)); float d = textureLod(u_letters, (c + clamp(q, .01, .99)) / vec2(8., 2.), 0.).r - .5; return clamp(d * px * .30 + .5, 0., 1.); }          // px: size of the letter in pixels
float halo(vec2 q, float which) { vec2 c = vec2(mod(which, 8.), floor(which / 8.)); return textureLod(u_letters, (c + clamp(q, .01, .99)) / vec2(8., 2.), 0.).r; }
`;
