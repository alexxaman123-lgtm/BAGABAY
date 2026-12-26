"""Builds the wall that runs behind every page: public/assets/wall/plaster.webp and plaster-small.webp.

One seamless piece of real plaster in the colour of the bare wall in the home photograph, lit from the upper left like it.
The relief and the wash come from three scans by Poly Haven, published under CC0 (free for commercial use, no credit needed):
  painted_plaster_wall, patterned_clay_plaster (normal maps, 2k, nor_gl) and plastered_wall_03 (colour, 2k, diff)
  https://polyhaven.com/a/painted_plaster_wall  https://polyhaven.com/a/patterned_clay_plaster  https://polyhaven.com/a/plastered_wall_03
The same plaster then goes onto the photographs of the home page, so the shop has one wall: public/assets/intro/wall-centered
(wide screens) and wall (phones), their out-of-focus copies for the opening film, and public/assets/rooms/home, the first
room of every product page.

Usage: python tools/build_wall.py <folder with the three jpg files> <folder with the photographs as they were>
       The second folder holds wall-centered.webp and wall.webp from before 26 December 2026 (git show 2404fa6:public/assets/intro/...).
       (needs numpy and Pillow)
"""
import pathlib
import sys

import numpy as np
from PIL import Image

SCANS, PHOTOS = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2])
OUT = pathlib.Path(__file__).resolve().parent.parent / 'public' / 'assets' / 'wall'
SIZE = 2048
TONE = np.array([229, 220, 205], np.float32)  # the wall round the canvas in public/assets/intro/wall-centered.webp
GRAIN, TROWEL, CLOUDS, WASH = 1.6, 2.5, 2.7, .8  # how strongly each layer shows, in steps of 255


def scan(name):
    return np.asarray(Image.open(SCANS / (name + '.jpg')).convert('RGB').resize((SIZE, SIZE), Image.LANCZOS)).astype(np.float32) / 255


def blur(layer, radius):
    """Gaussian blur that runs on over the edges, so a seamless scan stays seamless."""
    k = np.fft.fftfreq(SIZE)
    return np.real(np.fft.ifft2(np.fft.fft2(layer) * np.exp(-2 * np.pi ** 2 * radius ** 2 * (k[:, None] ** 2 + k[None, :] ** 2))))


def band(layer, fine, coarse):
    """Only what is larger than `fine` and smaller than `coarse`, at strength 1."""
    part = (blur(layer, fine) if fine else layer) - blur(layer, coarse)
    return (part - part.mean()) / part.std()


def lit(name):
    """The scan's relief in light that comes in low from the upper left."""
    light = np.array([-.6, .62, .5], np.float32)
    return np.clip((scan(name) * 2 - 1) @ (light / np.linalg.norm(light)), 0, None)


wash = scan('plastered_wall_03_diff').mean(2)
clouds = band(wash, 3, 330)
value = GRAIN * np.clip(band(lit('painted_plaster_wall_nor_gl'), 0, 40), -4, 3) + TROWEL * np.clip(band(lit('patterned_clay_plaster_nor_gl'), 1.2, 70), -3.5, 3) \
    + CLOUDS * clouds + WASH * np.clip(band(wash, 0, 14), -3, 3)
# Where the wash is thicker the wall is a trace warmer.
wall = TONE + value[..., None] + clouds[..., None] * np.array([.35, 0, -.35], np.float32)
wall += TONE - wall.mean((0, 1))
picture = Image.fromarray(np.clip(np.round(wall), 0, 255).astype(np.uint8))
OUT.mkdir(parents=True, exist_ok=True)
MARGIN = 256  # the wall runs on past its edges while it is made smaller, so the edges still meet
wide = Image.fromarray(np.pad(np.asarray(picture), ((MARGIN, MARGIN), (MARGIN, MARGIN), (0, 0)), mode='wrap'))
for name, size, quality in (('plaster', 1536, 86), ('plaster-small', 960, 84)):
    edge = MARGIN * size // SIZE
    small = wide.resize((size + 2 * edge, size + 2 * edge), Image.LANCZOS).crop((edge, edge, edge + size, edge + size))
    small.save(OUT / (name + '.webp'), quality=quality, method=6)  # AVIF shifts this quiet colour towards green
    got = np.asarray(Image.open(OUT / (name + '.webp')).convert('RGB')).astype(float)
    print(name, size, (OUT / (name + '.webp')).stat().st_size // 1024, 'KB, tone', got.mean((0, 1)).round(1), 'texture', got.std((0, 1)).round(1),
          '| step over the edge', round(float(np.abs(got[:, 0] - got[:, -1]).mean() + np.abs(got[0] - got[-1]).mean()) / 2, 2), 'inside', round(float(np.abs(np.diff(got, axis=1)).mean()), 2))
print('tone', np.asarray(picture).mean((0, 1)).round(1), 'texture', np.asarray(picture).astype(float).std((0, 1)).round(1))


# ---- The bench of the home photograph, standing against this same wall ----
ROOMS, INTRO = OUT.parent / 'rooms', OUT.parent / 'intro'
photo = Image.open(PHOTOS / 'wall-centered.webp').convert('RGB')
W, H = 2200, 1238
room = np.asarray(photo.resize((W, H), Image.LANCZOS)).astype(np.float32)
y, x = np.mgrid[0:H, 0:W].astype(np.float32)
x, y = x / W, y / H
SKIRTING = .872  # where the wall ends in the photograph
# How light falls on the bare wall: a smooth surface through everything that is certainly wall.
bare = (y < .52) | ((y < .84) & ((x < .27) | (x > .72)))
terms = np.stack([x ** i * y ** j for i in range(4) for j in range(4 - i)], -1)
pick = np.flatnonzero(bare.ravel())[::37]
fit, *_ = np.linalg.lstsq(terms.reshape(-1, terms.shape[-1])[pick], room.reshape(-1, 3)[pick], rcond=None)
light = terms @ fit


def soften(layer, radius):
    pad = int(radius * 3)
    wide = np.pad(layer, pad, mode='edge')
    ky, kx = np.fft.fftfreq(wide.shape[0])[:, None], np.fft.fftfreq(wide.shape[1])[None, :]
    return np.real(np.fft.ifft2(np.fft.fft2(wide) * np.exp(-2 * np.pi ** 2 * radius ** 2 * (kx ** 2 + ky ** 2))))[pad:-pad, pad:-pad]


ratio = room / light
smooth = lambda a, b, v: np.clip((v - a) / (b - a), 0, 1) ** 2 * (3 - 2 * np.clip((v - a) / (b - a), 0, 1))
# The bench, the books, the vase and everything from the skirting down stay as photographed; the wall between is plastered anew.
within = lambda left, right, top, foot: (x > left) & (x < right) & (y > top) & (y < foot)
books = within(.3335, .3945, .6305, .652) | within(.3285, .3975, .646, .672)
vase = within(.612, .69, .565, .672)                                        # white on white, so it needs a finer eye
bench = within(.305, .69, .655, SKIRTING)
colour = np.abs(ratio - soften(ratio.mean(2), 40)[..., None]).max(2) * np.where(vase, 2.4, 1)
thing = smooth(.09, .16, colour) * (vase | bench)
solid = np.clip(soften(thing, 1.4) * 1.7, 0, 1)
solid = np.maximum(np.maximum(solid, np.clip(soften(books.astype(np.float32), 1), 0, 1)), smooth(SKIRTING - .006, SKIRTING, y))
# The shadows round the bench, in their own warm colour, taken from the wall only and carried on behind the things.
seen = 1 - np.clip(soften(solid, 3) * 1.6, 0, 1)
near, wide_seen = soften(seen, 11), soften(seen, 45)
spread = lambda radius, amount: np.stack([soften(np.minimum(ratio[..., c], 1.03) * seen, radius) / np.maximum(amount, 1e-3) for c in range(3)], -1)
trust = smooth(.08, .35, near)[..., None]                                  # close to a thing there is little bare wall to go by, so look further round
shadow = np.clip(spread(11, near) * trust + spread(45, wide_seen) * (1 - trust), .5, 1.04)
across = 437 / 262                                                          # the photograph spans 4.4 m, one piece of wall 2.6 m
size = round(W / across)
piece = np.asarray(wide.resize((round((SIZE + 2 * MARGIN) * size / SIZE),) * 2, Image.LANCZOS)).astype(np.float32)
edge = round(MARGIN * size / SIZE)
piece = piece[edge:edge + size, edge:edge + size]
plaster = np.tile(piece, (2, 2, 1))[:H, :W]
even = (light / TONE) ** .5                                                  # half of the photograph's own falloff, so its edges meet the page
fresh = plaster * even * shadow
kept = room * (even * TONE / light)
result = kept * solid[..., None] + fresh * (1 - solid[..., None])
home = Image.fromarray(np.clip(np.round(result), 0, 255).astype(np.uint8))
home.save(ROOMS / 'home.webp', quality=84, method=6)
home.save(ROOMS / 'home.avif', quality=72, subsampling='4:4:4', speed=3)
home.save(INTRO / 'wall-centered.webp', quality=84, method=6)
print('home photograph', home.size, *(f'{(ROOMS / ("home" + end)).stat().st_size // 1024} KB {end[1:]}' for end in ('.webp', '.avif')))


# ---- The photograph for phones: the plaster on its wall, everything else and all its sunlight as it was ----
phone = Image.open(PHOTOS / 'wall.webp').convert('RGB')
W, H = 1080, round(1080 * phone.height / phone.width)
view = np.asarray(phone.resize((W, H), Image.LANCZOS)).astype(np.float32)
y, x = np.mgrid[0:H, 0:W].astype(np.float32)
x, y = x / W, y / H
base = np.stack([soften(view[..., c], 60) for c in range(3)], -1)
off = np.abs(view / np.maximum(base, 1) - 1).max(2)
warmth = view[..., 0] / np.maximum(view[..., 2], 1)                         # wood, floor and brass are far more orange than the wall
wall_only = (1 - smooth(1.42, 1.6, soften(warmth, 2))) * (1 - smooth(.8, .81, y)) * (1 - smooth(.12, .3, soften(off, 2)))
wall_only *= 1 - np.clip(soften(((x > .19) & (x < .33) & (y > .475) & (y < .61) | (x > .6) & (x < .8) & (y > .56) & (y < .61)).astype(np.float32), 4), 0, 1)  # vase, grasses, bowl and books
size = round(W * 262 / 220)
piece = np.asarray(wide.resize((round((SIZE + 2 * MARGIN) * size / SIZE),) * 2, Image.LANCZOS)).astype(np.float32)
edge = round(MARGIN * size / SIZE)
piece = np.tile(piece[edge:edge + size, edge:edge + size], (2, 2, 1))[:H, :W] / TONE
view *= 1 + (piece - 1) * wall_only[..., None]
phone_wall = Image.fromarray(np.clip(np.round(view), 0, 255).astype(np.uint8))
phone_wall.save(INTRO / 'wall.webp', quality=80, method=6)
print('phone photograph', phone_wall.size, (INTRO / 'wall.webp').stat().st_size // 1024, 'KB')

# Out of focus, for the first seconds of the opening film: the size and blur they always had.
for name, sharp in (('wall-centered', home), ('wall', phone_wall)):
    was = Image.open(PHOTOS / (name + '-soft.webp')).convert('RGB')
    detail = np.asarray(Image.open(PHOTOS / (name + '.webp')).convert('RGB').resize(was.size, Image.LANCZOS)).astype(np.float32)
    aim = np.asarray(was).astype(np.float32)
    radius = min(range(1, 60), key=lambda r: float(np.abs(np.stack([soften(detail[..., c], r) for c in range(3)], -1) - aim).mean()))
    now = np.asarray(sharp.resize(was.size, Image.LANCZOS)).astype(np.float32)
    Image.fromarray(np.clip(np.round(np.stack([soften(now[..., c], radius) for c in range(3)], -1)), 0, 255).astype(np.uint8)).save(INTRO / (name + '-soft.webp'), quality=80, method=6)
    print(name + '-soft', was.size, 'blur', radius, 'px')
