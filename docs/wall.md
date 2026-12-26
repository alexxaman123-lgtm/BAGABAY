# One wall

Every page hangs on one plaster wall, and so does the first room of every product page. When an artwork is opened the others fade, the chosen canvas stays on the wall it was hanging on and moves to its place.

- `--wall`, `--daylight` and `--dusk` in `src/gallery/gallery.css`: the plaster, and soft daylight from the upper left repeated once per stretch of wall. `body` and `.gp-wall` share them and are lined up by `--wall-y`.
- `tools/build_wall.py` makes the plaster from three CC0 scans by Poly Haven (named in the file) in the colour of the home photograph, puts the same plaster on both home photographs, and makes the first room (`public/assets/rooms/home`), which fades out into the page instead of ending in an edge.
- The other rooms are photographs of their own and stay as they were. They follow after the wall.
- The photographs as they were before: `git show 2404fa6:public/assets/intro/wall-centered.webp` and `wall.webp`.
