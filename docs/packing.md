# Packing a canvas

"Add to cart" on a product page packs the canvas before the cart opens: the page gives way to the bare wall it was hanging on, the box of the opening film rises, the real canvas with its chosen frame slides in, the lid closes, light runs over the gold, and the box shrinks into the bag. Then the cart opens with its checkout.

- `src/gallery/packing.ts` holds the scene and its timing (3.6 seconds the first time, about 2.6 after that in the same visit). `packingPlan.ts` holds the measures of the box, which grows with the canvas.
- The product's stage lends its canvas and the drawing surface (`CanvasStage.lend`) and gets them back at the end, so there is only ever one 3D surface on the page and the canvas looks the same in both.
- The box is fetched as soon as the canvas is up. Whoever is quicker sees the page clear at once, down to the canvas on its wall, and the box comes when it is there; after 3.5 seconds without it the cart opens as it is.
- A tap, a scroll or a key finishes it early. Visitors who ask for less motion, and devices without 3D, go straight to the cart. "Buy now" always does.
- The canvas is in the cart in every case, also when someone leaves the page in the middle of it. `checkPacking` in `checks/homepage-browser.mjs` covers all of this.
