#!/usr/bin/env python3
"""Generate 3/4-angle gallery-wrapped canvas mockups from each artwork in public/assets/designs.
Output: public/assets/canvas-3q/<slug>.webp (transparent background, soft shadow).
Usage: python3 tools/make_canvas_mockups.py
"""
import math, os, sys
import numpy as np
from PIL import Image, ImageFilter, ImageEnhance

SRC = 'public/assets/designs'
OUT = 'public/assets/canvas-3q'
YAW = math.radians(float(os.environ.get("YAW", 34)))
CAM = 3.2          # camera distance in units of canvas height
DEPTH = 0.06       # canvas depth relative to height (gallery wrap, slightly exaggerated)
SS = 2
OUT_W, OUT_H = 900 * SS, 1100 * SS

def persp_coeffs(dst, src):
    """Coefficients for PIL PERSPECTIVE: maps output(dst) pixel -> input(src) pixel."""
    A = []
    for (x, y), (u, v) in zip(dst, src):
        A.append([x, y, 1, 0, 0, 0, -u * x, -u * y])
        A.append([0, 0, 0, x, y, 1, -v * x, -v * y])
    b = [c for p in src for c in p]
    return np.linalg.solve(np.array(A, float), np.array(b, float)).tolist()

def warp(img, quad, size):
    """Warp img (full rectangle) onto quad (TL,TR,BR,BL in output px). Returns RGBA with alpha mask."""
    w, h = img.size
    src = [(0, 0), (w, 0), (w, h), (0, h)]
    co = persp_coeffs(quad, src)
    big = img.convert('RGBA')
    out = big.transform(size, Image.PERSPECTIVE, co, Image.BICUBIC)
    mask = Image.new('L', (w, h), 255).transform(size, Image.PERSPECTIVE, co, Image.BICUBIC)
    # supersampled polygon mask for clean edges
    ss = 2
    m = Image.new('L', (size[0] * ss, size[1] * ss), 0)
    from PIL import ImageDraw
    ImageDraw.Draw(m).polygon([(x * ss, y * ss) for x, y in quad], fill=255)
    m = m.resize(size, Image.LANCZOS)
    out.putalpha(m)
    return out

def project(pt, scale):
    x, y, z = pt
    c, s = math.cos(YAW), math.sin(YAW)
    xr = x * c + z * s
    zr = -x * s + z * c
    k = CAM / (CAM - zr)
    return (xr * k * scale, -y * k * scale)

def build(path, outpath):
    art = Image.open(path).convert('RGB')
    aw, ah = art.size
    H = 1.0
    W = aw / ah
    d = DEPTH
    hw, hh, hd = W / 2, H / 2, d / 2
    # front face (z=+hd), TL,TR,BR,BL ; side faces visible depends on yaw sign (right side)
    front = [(-hw, hh, hd), (hw, hh, hd), (hw, -hh, hd), (-hw, -hh, hd)]
    right = [(-hw, hh, -hd), (-hw, hh, hd), (-hw, -hh, hd), (-hw, -hh, -hd)]   # left wrap: TL(back),TR(front),BR(front),BL(back)
    # fit scale so projected bbox fits the output
    pts = [project(p, 1) for p in front + right]
    xs, ys = [p[0] for p in pts], [p[1] for p in pts]
    bw, bh = max(xs) - min(xs), max(ys) - min(ys)
    scale = min(OUT_W * 0.80 / bw, OUT_H * 0.78 / bh)
    cx = (max(xs) + min(xs)) / 2
    cy = (max(ys) + min(ys)) / 2
    def to_px(p):
        x, y = project(p, scale)
        return (OUT_W / 2 + (x - cx * scale), OUT_H * 0.46 + (y - cy * scale))
    fq = [to_px(p) for p in front]
    rq = [to_px(p) for p in right]
    size = (OUT_W, OUT_H)
    canvas = Image.new('RGBA', size, (0, 0, 0, 0))

    # --- shadow: soft contact + cast shadow on the wall/floor behind-right
    sh = Image.new('L', size, 0)
    from PIL import ImageDraw
    sd = ImageDraw.Draw(sh)
    allq = fq + rq
    off = (28 * SS, 34 * SS)
    poly = [rq[0], fq[1], fq[2], rq[3]]
    sd.polygon([(x + off[0], y + off[1]) for x, y in poly], fill=120)
    sh = sh.filter(ImageFilter.GaussianBlur(26 * SS))
    tight = Image.new('L', size, 0)
    ImageDraw.Draw(tight).polygon([(x + 8 * SS, y + 12 * SS) for x, y in poly], fill=110)
    tight = tight.filter(ImageFilter.GaussianBlur(9 * SS))
    shadow = Image.new('RGBA', size, (48, 32, 24, 0))
    a = np.maximum(np.array(sh, float) * 0.55, np.array(tight, float) * 0.6).astype(np.uint8)
    shadow.putalpha(Image.fromarray(a))
    canvas.alpha_composite(shadow)

    # --- side (wrap): mirror the right edge strip of the art, darkened with a light gradient
    strip_w = max(8, int(aw * d / W * 1.0))
    strip = art.crop((0, 0, strip_w, ah)).transpose(Image.FLIP_LEFT_RIGHT)
    strip = strip.resize((max(40, strip_w), ah))
    side = warp(strip, rq, size)
    arr = np.array(side).astype(float)
    arr[..., :3] *= 0.52
    side = Image.fromarray(arr.clip(0, 255).astype(np.uint8), 'RGBA')
    canvas.alpha_composite(side)

    # --- front face with subtle light falloff + canvas weave highlight
    face = art.copy()
    gx = np.linspace(1.06, 0.90, aw)[None, :, None]
    gy = np.linspace(1.04, 0.96, ah)[:, None, None]
    fa = (np.array(face).astype(float) * gx * gy).clip(0, 255).astype(np.uint8)
    face = Image.fromarray(fa)
    fimg = warp(face, fq, size)
    canvas.alpha_composite(fimg)

    # thin highlight line on the front/side edge
    from PIL import ImageDraw
    hl = Image.new('RGBA', size, (0, 0, 0, 0))
    ImageDraw.Draw(hl).line([fq[0], fq[3]], fill=(255, 255, 255, 80), width=2 * SS)
    canvas.alpha_composite(hl)

    canvas = canvas.resize((OUT_W // SS, OUT_H // SS), Image.LANCZOS)
    canvas.save(outpath, 'WEBP', quality=88, method=6)

def main():
    os.makedirs(OUT, exist_ok=True)
    files = sorted(f for f in os.listdir(SRC) if f.endswith('.webp'))
    only = sys.argv[1:]
    for f in files:
        if only and f[:-5] not in only:
            continue
        build(os.path.join(SRC, f), os.path.join(OUT, f))
        print('ok', f)

if __name__ == '__main__':
    main()
