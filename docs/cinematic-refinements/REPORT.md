# Final UI, animation and admin refinements

Built on branch `feature/cinematic-refinements`.

## What changed

| Area | Before | Now |
|---|---|---|
| Opening | A short unboxing inside the hero | A full-screen 3.6 s film: closed box, opening, canvas lifting out, wall, then room, then header and text. It ends exactly on the real hero. First visit only, with Skip, Escape and reduced-motion support |
| Header | Two separate pills | One header on every page, clear at the top and frosted glass after a scroll, with no layout movement |
| Collections | Shapes mixed in one row | One shape per row at equal sizes, exactly two columns on phones, no "All 5" or "All 8" labels |
| Wall | Plain colour, different in places | One softly textured wall behind every page |
| Opening an artwork | Canvas and room arrived together | Canvas moves, the wall appears, the canvas settles, then the room and its light. Back plays it in reverse |
| 3D view | Every swipe turned the canvas, so people got stuck | Dragging the canvas turns it. Swiping beside it, or from either edge, changes the room. Vertical swipes scroll |
| Page changes | Pages could visibly scroll to the top or back | New pages open at the top. Back returns to the same place in one step |
| Admin | Five screens | Twelve sections, all reading real store data, on desktop and phone |

Also fixed: the frosted blur was being dropped by the production build in every browser except Safari; the save heart was invisible on dark artworks and now sits beside the price; a turning canvas could cover the menu.

## Checks

- 77 unit tests pass.
- Browser suite passes at 1280, 1440, 1920, 768, 390 and 320 px wide, plus touch, a 6x slowed phone, no WebGL and reduced motion.
- All 196 product options match the cart.
- 47 addresses at nine screen widths: no errors and no sideways scrolling.
- Opening film: 3.60 to 3.62 s, no slow frames, also on a 4x slowed phone.
- Scrolling, turning and changing rooms hold 60 frames a second on a 4x slowed phone. Opening a product has one or two pauses of about 0.1 s before the canvas moves (before: up to 0.2 s).
- Admin on desktop and phone: wrong password refused, revenue correct for every period, order and cost changes saved, product edits leave prices and SKUs untouched, removing a product asks first.

Browser checks ran in Chrome on a Mac with phone sizes and touch simulated. Safari on a real iPhone has not been tested.

## Not touched

Prices, margins, SKUs, Razorpay, Qikink, Cloudflare settings, SEO text, policies and artwork files. The only server change is one read-only list in the admin data: checkouts without a confirmed payment. It leaves out who the shopper was.

## About the pictures

- Admin pictures use invented sample orders ("Sample Customer 27"), not your store's data.
- The box in the opening film is an illustration, not a photograph of your packaging.
- The blue dot in the recordings marks the finger or mouse. It is not on the site.

Files: `desktop-before-after.webp`, `mobile-before-after.webp`, `admin-before-after.webp`, `admin-all-sections-desktop.webp`, `admin-all-sections-mobile.webp`, and `recordings/` with opening, header, gallery and navigation, each for mobile and desktop. The recordings (27 MB) are kept on the owner's computer, not in the repository.
