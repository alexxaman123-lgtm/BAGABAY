#!/usr/bin/env python3
"""Every picture a product needs, from one artwork file.

    python3 tools/make_product_mockups.py <slug> <artwork file>
    python3 tools/make_product_mockups.py list.json          [{"slug": "...", "file": "..."}, ...]
    python3 tools/make_product_mockups.py --check            draws an existing product again and prints the difference

Writes to public/assets:
    designs/<slug>.webp            the artwork alone, edge to edge
    designs/sm/<slug>.webp         card-sized copy
    canvas-3q/<slug>.webp          three-quarter view on a transparent ground (tools/make_canvas_mockups.py)
    mockups/<slug>-angle.webp      white studio, turned canvas
    mockups/<slug>-closeup.webp    white studio, corner and wrapped edge
    mockups/<slug>-room1.webp      living room, above the linen sofa
    mockups/<slug>-room2.webp      minimal interior, above the oak sideboard

Camera, canvas depth, shading, shadows and the studio background were measured from the pictures of the first 18
products, so new products hang in exactly the same scenes. Any proportion works; nothing is cropped or stretched.
"""
import json, os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import make_canvas_mockups as three_quarter

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'assets')
W, H, SS = 1200, 896, 3
FULL = dict(portrait=613, landscape=886, square=942)      # widths of the published artwork, see src/catalog/editorial.ts
SMALL = dict(portrait=400, landscape=560, square=480)

# plane: projection of the canvas face (units: canvas height); depth: the same for one canvas thickness behind it;
# shadow layers: strength, right, down, blur in px; background: a smooth surface, one row per term, for R, G, B.
STUDIO = {
    'angle': dict(
        plane=[737.659357, 113.201611, 624.628752, -3.07559, 598.252666, 433.702609, 0.190223, -0.115286],
        depth=[-1.45709, 17.67563, 0.01573],
        shadow=[(0.218, -8.21, 8.5, 3.98), (0.245, -25, 15.9, 23.5)],
        sizes=dict(portrait=1.0, landscape=0.7435, square=0.9577), centred=True,
        background=[
            [242.71, 244.14, 245.908],
            [-7.586, -6.654, -3.939],
            [0.627, 0.678, 0.483],
            [2.179, 2.158, -0.106],
            [-0.451, -0.917, -0.571],
            [6.079, 5.127, 4.032],
            [-0.465, 0.611, 0.23],
            [-1.83, -1.323, -2.495],
            [0.206, -0.28, -0.116],
            [0.115, 0.005, 0.222],
            [2.144, 1.785, 1.953],
            [-0.101, 0.649, 0.358],
            [-1.055, -0.97, -0.236],
            [0.244, 0.045, 0.144],
            [-0.035, -0.232, -0.184],
        ]),
    'closeup': dict(
        plane=[808.327449, 434.8916, 71.807294, -115.191905, 101.948968, 379.926121, 0.359358, -0.317876],
        depth=[6.01001, 37.00815, 0.00895],
        shadow=[(0.255, -8.01, 10.8, 3.41), (0.252, -39.5, 21.9, 20.6)],
        sizes=dict(portrait=1.0, landscape=1.0, square=1.0), centred=False,
        background=[
            [242.34, 243.781, 245.393],
            [-6.434, -5.555, -4.048],
            [0.965, 0.927, 1.145],
            [1.322, 1.323, 0.175],
            [-0.604, -0.925, -0.575],
            [7.487, 6.459, 4.129],
            [-0.47, 0.673, 0.463],
            [-2.047, -1.528, -2.129],
            [0.089, -0.177, 0.027],
            [1.14, 1.11, 1.579],
            [2.102, 1.625, 2.668],
            [-0.154, 0.791, -0.538],
            [-2.101, -2.092, 0.087],
            [0.366, -0.134, -0.359],
            [-0.946, -1.467, -1.048],
        ]),
}
ROOMS = {
    'room1': dict(plate='linen', centre=(619.8, 295.6), shadow=[(0.203, 4.95, 6.2, 2.45), (0.194, 11.5, 8.77, 10.2)]),
    'room2': dict(plate='oak', centre=(589.7, 303.8), shadow=[(0.166, 5.08, 6.01, 2.24), (0.215, 10.9, 8.1, 10)]),
}
ROOM_HEIGHT = dict(portrait=386.0, landscape=323.2, square=357.6)
SIDE = (8.0, 2.7, 2.9)                                     # the visible right side in a room: width, inset above and below


def family(size):
    ratio = size[0] / size[1]
    return 'square' if .95 <= ratio <= 1.05 else 'landscape' if ratio > 1 else 'portrait'

def coefficients(quad, size):
    """PIL perspective coefficients that lay a picture of this size on a quadrilateral (corners clockwise from top left)."""
    w, h = size; rows, right = [], []
    for (x, y), (u, v) in zip(quad, [(0, 0), (w, 0), (w, h), (0, h)]):
        rows += [[x, y, 1, 0, 0, 0, -u * x, -u * y], [0, 0, 0, x, y, 1, -v * x, -v * y]]; right += [u, v]
    return np.linalg.solve(np.array(rows, float), np.array(right, float)).tolist()

def lay(canvas, picture, quad):
    """Draws a picture on a quadrilateral with clean edges. canvas is SS times the final size."""
    q = [(x * SS, y * SS) for x, y in quad]
    longest = max(np.hypot(q[1][0] - q[0][0], q[1][1] - q[0][1]), np.hypot(q[2][0] - q[3][0], q[2][1] - q[3][1])), max(np.hypot(q[3][0] - q[0][0], q[3][1] - q[0][1]), np.hypot(q[2][0] - q[1][0], q[2][1] - q[1][1]))
    size = tuple(max(8, min(old, round(new))) for old, new in zip(picture.size, longest))
    if size != picture.size: picture = picture.resize(size, Image.LANCZOS)            # no finer than it is shown, so nothing shimmers
    pad = 4                                                                           # the picture runs on a little, so its rim never mixes with black
    a = np.pad(np.asarray(picture), ((pad, pad), (pad, pad), (0, 0)), 'edge'); picture = Image.fromarray(a)
    c = coefficients(q, size); warp = lambda x, y: ((c[0] * x + c[1] * y + c[2]) / (c[6] * x + c[7] * y + 1), (c[3] * x + c[4] * y + c[5]) / (c[6] * x + c[7] * y + 1))
    shifted = [c[0] + pad * c[6], c[1] + pad * c[7], c[2] + pad, c[3] + pad * c[6], c[4] + pad * c[7], c[5] + pad, c[6], c[7]]
    face = picture.transform(canvas.size, Image.PERSPECTIVE, shifted, Image.BICUBIC)
    mask = Image.new('L', canvas.size, 0); ImageDraw.Draw(mask).polygon(q, fill=255)
    canvas.paste(face, (0, 0), mask)

def hull(points):
    points = sorted(map(tuple, points))
    def half(points):
        out = []
        for p in points:
            while len(out) > 1 and (out[-1][0] - out[-2][0]) * (p[1] - out[-2][1]) - (out[-1][1] - out[-2][1]) * (p[0] - out[-2][0]) <= 0: out.pop()
            out.append(p)
        return out[:-1]
    return half(points) + half(points[::-1])

def shade(ground, outline, layers):
    """Soft shadows of an outline on a ground (float array)."""
    for strength, dx, dy, blur in layers:
        mask = Image.new('L', (W * 2, H * 2), 0); ImageDraw.Draw(mask).polygon([((x + dx) * 2, (y + dy) * 2) for x, y in outline], fill=255)
        ground = ground * (1 - strength * np.asarray(mask.filter(ImageFilter.GaussianBlur(blur * 2)).resize((W, H), Image.BOX), np.float32)[..., None] / 255)
    return ground

def front(art): return Image.fromarray((np.asarray(art, np.float32) * .911 + 7.6).clip(0, 255).astype(np.uint8))

def wrapped(art, edge):
    """The artwork carried round one side: mirrored at the edge, darker towards the front."""
    w, h = art.size; d = max(4, round(.09 * h))
    if edge == 'left': strip = art.crop((0, 0, d, h)).transpose(Image.FLIP_LEFT_RIGHT)               # right side of the strip meets the face
    elif edge == 'right': strip = art.crop((w - d, 0, w, h)).transpose(Image.FLIP_LEFT_RIGHT)        # left side meets the face
    else: strip = art.crop((0, h - d, w, h)).transpose(Image.FLIP_TOP_BOTTOM)                        # top meets the face
    a = np.asarray(strip, np.float32); fall = lambda n: .56 + .16 * np.linspace(0, 1, n) ** 1.5
    if edge == 'left': a = a * fall(a.shape[1])[None, ::-1, None]
    elif edge == 'right': a = a * fall(a.shape[1])[None, :, None]
    else: a = a * (.60 - .05 * np.linspace(0, 1, a.shape[0]))[:, None, None]
    return Image.fromarray(a.clip(0, 255).astype(np.uint8))

def finish(ground, draw):
    big = Image.fromarray(ground.clip(0, 255).astype(np.uint8)).resize((W * SS, H * SS), Image.BICUBIC); draw(big)
    return big.resize((W, H), Image.LANCZOS)

def studio(art, view):
    s = STUDIO[view]; kind = family(art.size); h = s['sizes'][kind]; w = h * art.width / art.height; x0, y0 = (-w / 2, -h / 2) if s['centred'] else (0, 0)
    P = np.append(s['plane'], 1).reshape(3, 3); q = np.array([(x0, y0, 1), (x0 + w, y0, 1), (x0 + w, y0 + h, 1), (x0, y0 + h, 1)]) @ P.T
    face = q[:, :2] / q[:, 2:]; b = q + np.array(s['depth']); back = b[:, :2] / b[:, 2:]
    y, x = np.mgrid[0:H, 0:W]; x = x / 600 - 1; y = y / 448 - 1; terms = [x ** i * y ** j for i in range(5) for j in range(5 - i)]
    ground = shade(np.tensordot(np.stack(terms, -1), np.array(s['background']), 1).astype(np.float32), [tuple(p) for p in back], s['shadow'])
    def draw(big):
        lay(big, wrapped(art, 'left'), [back[0], face[0], face[3], back[3]])
        lay(big, wrapped(art, 'bottom'), [face[3], face[2], back[2], back[3]])
        lay(big, front(art), face)
    return finish(ground, draw)

def room(art, view):
    s = ROOMS[view]; h = ROOM_HEIGHT[family(art.size)]; w = h * art.width / art.height; cx, cy = s['centre']; left, right = h * .9955 / 2 - .8, h * 1.0035 / 2 - .8
    face = np.array([(cx - w / 2, cy - left), (cx + w / 2, cy - right), (cx + w / 2, cy + right), (cx - w / 2, cy + left)]); d, above, below = SIDE
    side = [face[1], (face[1][0] + d, face[1][1] + above), (face[2][0] + d, face[2][1] - below), face[2]]
    plate = np.asarray(Image.open(os.path.join(ROOT, 'rooms', s['plate'] + '.webp')).convert('RGB'), np.float32)
    ground = shade(plate, hull([*face, *side]), s['shadow'])
    def draw(big): lay(big, wrapped(art, 'right'), side); lay(big, front(art), face)
    return finish(ground, draw)

def make(slug, file):
    art = Image.open(file).convert('RGB'); kind = family(art.size)
    save = lambda image, path, quality: (os.makedirs(os.path.dirname(os.path.join(ROOT, path)), exist_ok=True), image.save(os.path.join(ROOT, path), 'WEBP', quality=quality, method=6))
    scaled = lambda width: art.resize((width, round(width * art.height / art.width)), Image.LANCZOS)
    save(scaled(FULL[kind]), 'designs/%s.webp' % slug, 90); save(scaled(SMALL[kind]), 'designs/sm/%s.webp' % slug, 82)
    for view in STUDIO: save(studio(art, view), 'mockups/%s-%s.webp' % (slug, view), 86)
    for view in ROOMS: save(room(art, view), 'mockups/%s-%s.webp' % (slug, view), 86)
    os.makedirs(os.path.join(ROOT, 'canvas-3q'), exist_ok=True); three_quarter.build(os.path.join(ROOT, 'designs', slug + '.webp'), os.path.join(ROOT, 'canvas-3q', slug + '.webp'))
    return slug, kind

def check():
    for slug in ('mahadev-dhyana-stretched-canvas', 'seven-white-horses-golden-sunset-canvas', 'gaja-lakshmi-royal-abundance-canvas'):
        art = Image.open(os.path.join(ROOT, 'designs', slug + '.webp')).convert('RGB')
        for view in (*STUDIO, *ROOMS):
            new = studio(art, view) if view in STUDIO else room(art, view); old = Image.open(os.path.join(ROOT, 'mockups', '%s-%s.webp' % (slug, view))).convert('RGB')
            print('%-42s %-8s average difference %.2f of 255' % (slug, view, np.abs(np.asarray(new, float) - np.asarray(old, float)).mean()))

if __name__ == '__main__':
    args = sys.argv[1:]
    if args == ['--check']: check()
    elif len(args) == 1:
        from concurrent.futures import ProcessPoolExecutor
        jobs = json.load(open(args[0], encoding='utf-8'))
        with ProcessPoolExecutor(4) as pool:
            for slug, kind in pool.map(make, [j['slug'] for j in jobs], [j['file'] for j in jobs]): print('ok', kind, slug)
    elif len(args) == 2: print('ok', *make(*args))
    else: sys.exit(__doc__)
