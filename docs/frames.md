# Frames on the product page

`src/gallery/frames.ts` builds every frame in 3D around the canvas; `src/gallery/finish.ts` holds the measures, which pages can read without loading the 3D code. Colours: black, gold, white. Kinds: box and floater.

- **Box frame.** Measured on the owner's photograph of a finished white one (26 December 2026): a flat moulding about 2 cm wide, satin paint, mitred corners with a hairline joint, the picture a few millimetres below the front edge with a thin shadow along it. The plastic on the corners in that photograph is packing and is not drawn. Black is the same frame in matt black.
- **Floater frame.** Usual measures of such frames: an L-shaped moulding 1.2 cm wide, 9 mm of dark gap all round, the canvas 4 mm below the rim. The owner has no photograph of one yet; when there is one, correct `PROFILE.floater`.
- **Gold is a metal.** It has no colour of its own except what it reflects, so it needs surroundings that suit it: `SCREENS` is a small studio made of light. Grey surroundings make gold olive, and stripes painted on it look like wood.
- **Order of drawing.** Frames are marked transparent although they are not: the shadows on the wall are transparent too, and anything drawn before them gets the shadow painted on top. That is what made gold look brown on the wall until 26 December 2026.
- **Without 3D** the frame is drawn flat around the picture with `FLAT_FRAME`.

Adding a colour: `FrameColour` in `src/types/commerce.ts`, its name in `colourNames`, a paint in `frames.ts`, `FLAT_FRAME`, a swatch in `frames.css`, and the names in `AdminProductModal.tsx`. Products stored earlier get the new options through `upgradeCanvas`. `checkFrames` in `checks/homepage-browser.mjs` measures the colours on the wall.
