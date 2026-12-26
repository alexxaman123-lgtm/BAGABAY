"""Where the painting hangs in every picture of the villa film, so that it can fly out of the film when someone taps it.

Reads the camera of every shot (camera.json, written by the render) and writes src/components/villaPath.ts: for every shot
the pictures where the movement changes, with the middle, width and height of the painting. In between it moves evenly enough.

Usage: python tools/film_path.py <folder with the shots s1, s3, ...>      (needs numpy)
"""
import json
import pathlib
import sys

import numpy as np

SHOTS = [('s1', 300), ('s3', 82), ('s4', 72), ('s5', 67), ('s2', 77), ('s9', 110), ('s10', 144)]
START = 14 + 72                                        # the first picture of the film, as in build_film.sh
MIDDLE, SIDE = np.array([-.87, 4.17, 1.60]), .9144     # the painting on its wall, metres
TOLERANCE, CLOSE = .004, .02                           # of the height of the film: 3 pixels on a laptop, and 16 in a close-up


def project(camera, across, up):
    """Where points of the painting are in the picture: from its middle to the right and down, as parts of the height of the film."""
    points = MIDDLE + np.stack([across, np.zeros_like(across), up], -1) * SIDE
    q = (points - np.array(camera['pos'])) @ np.array(camera['rot'])
    return np.stack([q[:, 0], -q[:, 1]]) / -q[:, 2] * camera['lens'] / 36 * 16 / 9


def seen(camera):
    """Middle, width and height of the painting in one picture."""
    x, y = project(camera, np.array([-.5, -.5, .5, .5]), np.array([-.5, .5, -.5, .5]))
    height = (abs(y[0] - y[1]) + abs(y[2] - y[3])) / 2
    if height < 1.2:
        # Seen from the side it is narrower than high, which is how the shop finds out how far the canvas is turned (origin.ts).
        return [(x.min() + x.max()) / 2, (y.min() + y.max()) / 2, x.max() - x.min(), height]
    # A close-up: the canvas leaves unturned, in the place and size in which it covers best what can be seen of the painting.
    corner = x[3], y[3]
    across, up = (a.ravel() for a in np.meshgrid(np.linspace(-.5, .5, 81), np.linspace(-.5, .5, 81)))
    x, y = project(camera, across, up)
    inside = (abs(x) < 8 / 9) & (abs(y) < .5)
    one, none = np.ones(inside.sum()), np.zeros(inside.sum())
    right, down, side = np.linalg.lstsq(np.block([[one[:, None], none[:, None], across[inside][:, None]], [none[:, None], one[:, None], -up[inside][:, None]]]), np.r_[x[inside], y[inside]], rcond=None)[0]
    # Where only its upper right corner is in the picture, the rest would leave and enter the screen on its way: it starts smaller, from that corner.
    if abs(corner[0]) < 8 / 9 and abs(corner[1]) < .5:
        side = 1.4
        right, down = corner[0] - side / 2, corner[1] + side / 2
    return [right, down, side, side]


def thin(track, first, last):
    """Drops the pictures that lie on a straight line between their neighbours."""
    if last - first < 2:
        return [first]
    t = np.linspace(0, 1, last - first + 1)[:, None]
    off = np.abs(track[first:last + 1] - (track[first] * (1 - t) + track[last] * t)).max(1)
    worst = int(off.argmax())
    return [first] if off[worst] < (CLOSE if track[first, 3] > 1.2 else TOLERANCE) else thin(track, first, first + worst) + thin(track, first + worst, last)


def path(folder):
    shots, at = [], 0
    for name, length in SHOTS:
        way = json.loads((pathlib.Path(folder) / name / 'camera.json').read_text())
        track = np.array([seen(way[str(k)]) for k in range(1, length + 1)])
        skip = max(0, START - at)
        if skip < length:
            keep = thin(track, skip, length - 1) + [length - 1]
            shots.append([[at + k - START, *(np.round(track[k] * 1000).astype(int).tolist())] for k in keep])
        at += length
    return shots


if __name__ == '__main__':
    shots = path(sys.argv[1])
    out = pathlib.Path(__file__).resolve().parent.parent / 'src' / 'components' / 'villaPath.ts'
    rows = '\n'.join('  [' + ', '.join('[' + ', '.join(map(str, p)) + ']' for p in shot) + '],' for shot in shots)
    out.write_text('/**\n * Where the painting hangs in the villa film, made by tools/film_path.py. One line for every shot: number of the picture (24 a second),\n'
                   ' * the middle of the painting to the right of and below the middle of the film, its width and its height, in thousandths of the height of the film.\n */\n'
                   'export const VILLA_PATH: [picture: number, right: number, down: number, width: number, height: number][][] = [\n' + rows + '\n];\n', encoding='utf-8', newline='\n')
    print(sum(map(len, shots)), 'places in', len(shots), 'shots')
