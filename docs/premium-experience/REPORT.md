# Premium experience: what changed, what was measured, what is open

Branch `feature/premium-experience`, 17 December 2026. Not deployed. Screenshots in this folder show before on the left, after on the right.

## Problems found on the live site

| Problem | Cause |
|---|---|
| Artwork soft on product pages | Files are only 857–942 px on their long side, shown at up to 1,542 device px. 3D drawing was also capped at 2x on 3x phones, softened by default texture filtering, and never went back to full resolution after moving |
| Collections out of line | Each canvas was sized differently, with captions hanging from each one |
| Background changed between sections | Gradients, spotlights, a hero photo, white panels, black bar and footer |
| Policy pages looked like another site | Their own header, white cards and footer |
| Thin search presence | Titles repeated long product names, one page type, no articles or themed pages, old zodiac text in the default metadata |

## What was built

- **Product page:** opens straight into a room. Six swipeable places: living room, minimal interior, full turn, console wall, texture and edge, another interior. Zodiac and Vastu works get contemporary rooms, devotional works warmer ones. One 3D canvas leaves the wall, turns and settles on the next.
- **Scale:** rooms open at 24 × 36 in (36 × 36 for squares), marked "Shown at". Choosing a size redraws the canvas at its real size. The size in the cart is still the one selected.
- **Full rotation:** front, wrapped edges and a pine back. Drag, flick, or arrow keys. Photographs stand in without WebGL.
- **Homepage:** aligned Gods, Divine and Zodiac grids; "Find the right size" removed; one sunlit parallax room. Hero and bestseller carousel files are unchanged.
- **One background:** `--bb-shell` (#e9e2d4), sampled from the bestseller wall, on every page, drawer, policy and footer.
- **Delivery estimate:** today plus 10 calendar days in India time, beside Add to cart, in the cart and at checkout. Display only.
- **Short names** on cards and pages. Full names remain in metadata, structured data and orders.
- **Content:** 7 collection pages, the Journal with 12 sourced articles, and a 404 page.

## Search: keywords and pages

Grouped by intent. No volumes or difficulty figures are given because none were available to check.

| Intent | Examples | Page |
|---|---|---|
| Canvas art, buying | canvas wall art, canvas paintings for home | `/shop`, `/` |
| Living room | living room wall art, large canvas | `/collections/living-room-wall-art` |
| Deities | god paintings, Ganesha, Shiva, Krishna, Saraswati canvas | `/collections/god-paintings` and product pages |
| Spiritual | Buddha, Kashi, meditation wall art | `/collections/spiritual-wall-art` |
| Vastu | Vastu paintings for home | `/collections/vastu-paintings` |
| Seven horses | 7 horses painting, direction | `/collections/seven-horses-paintings` and its article |
| Folk art | Madhubani, Pichwai, peacock, elephant | `/collections/indian-folk-art` and the Pichwai article |
| Gifting | housewarming, griha pravesh gifts | `/collections/housewarming-gifts` and its article |
| Questions | canvas size, care, meaning, placement | The 12 Journal articles |

Left out because there are too few matching products, or another page already covers them: zodiac signs, Krishna only, Pichwai only, Radha Krishna, Nataraja, large canvas.

All 18 product addresses are now descriptive. The old ones redirect permanently (301), keeping query strings. Every page has a unique title, description, canonical, social tags and structured data (Product, Offer, Breadcrumb, Article, Organization, WebSite, ItemList). No ratings or reviews are claimed.

## Competitors

Fully readable: WallMantra, Fizdi. Homepage only: The Artment, ArtZolo, Chumbak. Blocked, so nothing is claimed: Nestasia, Desenio, JUNIQE.

- WallMantra leads with room scenes but has no texture close-up and uses very long names.
- Fizdi serves large responsive images but shows mostly flat art.
- The Artment uses short, evocative names.

Taken from this: lead with a room at true scale, keep names short on the page and descriptive in the title, and put the delivery date beside the button.

## Measurements

Local production build running the real Worker code. Median of 3 runs. Phone: 390 px, 4x slower CPU, 1.6 Mbps, 150 ms. These are lab figures, not field data. INP is the slowest of a few scripted taps.

| Page | LCP before | LCP after | CLS after | INP after |
|---|---|---|---|---|
| Home, phone | 0.89 s | 0.88 s | 0.040 | 72 ms |
| Product, phone | 1.06 s | 1.16 s | 0.000 | 72 ms |
| Shop, phone | 0.88 s | 0.80 s | 0.000 | 128 ms |
| Article, phone | new | 1.04 s | 0.000 | 48 ms |
| Product, desktop | 0.28 s | 0.22 s | 0.005 | 48 ms |

On a slow phone the product page paints its room first and hangs the artwork once the scripts arrive, so LCP there measures the room photograph.

## Tests

- 71 of 71 unit and server tests.
- Browser suite at 1280, 1440, 1920, 768, 390 and 320 px: hero, carousel, opening and returning to the same position, gallery, full turn, touch, sticky bar, no WebGL, reduced motion, 196 size and finish prices matched in the cart, checkout form reached.
- All 47 sitemap addresses at 375, 390, 393, 430, 768, 1024, 1280, 1440 and 1920 px (423 page views): no sideways scroll, broken images, console errors or misaligned rows.

Not tested: a real payment or order, real iPhones or Safari, Google's Rich Results tool, Search Console.

## Needs the owner

1. **High-resolution artwork for all 18 products.** Originals on file are about 612 × 857 (portrait), 882 × 586 (landscape) and 942 × 942 (square). At least 2,400 px on the long side is needed for sharp close-ups. Nothing was upscaled.
2. **A photograph of the real back.** Depth (0.75 in) and pine come from the product specification. Bar width and the canvas fold are typical, not confirmed.
3. **Frame photographs.** Rooms always show the canvas unframed, and the page says so when a frame is chosen.
4. **Delivery promise.** 10 calendar days can be shorter than the shipping policy allows: 2 business days to dispatch plus 7–10 for remote addresses.
5. **Policy wording, left unchanged:**
   - Privacy policy and FAQ list only three sizes.
   - The terms have no effective date.
   - The old policy page layout carried a "Free India shipping … ₹1,499 or more" line, which contradicts the shipping policy (delivery is included on every order). The line is no longer shown.
   - "5% off above ₹999" also applies at exactly ₹999.
   - Support email is on bagabay.in, the shop on bagabay.com.
6. **Vastu notes** should be read by someone whose judgement you trust.
7. **Room photographs** are 1,200–1,672 px wide and a little soft on very large screens.

## Changed on purpose

Quick add and the size menu are gone from shop cards; buying starts on the product page or in search. A simple "B" icon was added because the site had none.

## Deploying and going back

Merging to `main` publishes bagabay.com automatically. To go back, revert to `aaf6857`. The new product, collection and Journal addresses would then stop working, so a revert is cleanest before Google has indexed them.

Room photographs were cleared of their printed art with `tools/build-rooms.mjs` (needs `sharp`). Small card images in `public/assets/designs/sm` are 400, 560 and 480 px wide copies of the originals. Artwork uploaded through the admin does not need one; artwork added to `public/assets/designs` does, and a test checks for it.

## Files

Untouched: prices, SKUs, products, payment, order, fulfilment, admin and database code, policy text, hero and carousel files.

- changed: `checks/homepage-browser.mjs`
- changed: `index.html`
- changed: `package.json`
- removed: `public/assets/gallery/plaster.webp`
- changed: `src/App.tsx`
- changed: `src/components/AccountSearchOverlays.tsx`
- changed: `src/components/CanvasProductCard.tsx`
- changed: `src/components/CartCheckoutDrawer.tsx`
- changed: `src/components/CatalogPage.tsx`
- changed: `src/components/InfoPageView.tsx`
- changed: `src/components/ProductPageView.tsx`
- changed: `src/components/ShopCatalogModal.tsx`
- changed: `src/components/StorefrontView.tsx`
- changed: `src/gallery/GalleryWall.tsx`
- changed: `src/gallery/ProductStage.tsx`
- removed: `src/gallery/RoomPreview.tsx`
- changed: `src/gallery/WallCanvas.tsx`
- changed: `src/gallery/canvasEngine.ts`
- changed: `src/gallery/flight.ts`
- changed: `src/gallery/gallery.css`
- changed: `src/gallery/gallery.test.ts`
- changed: `src/index.css`
- changed: `src/utils/seo.ts`
- removed: `tools/gallery-textures.html`
- changed: `worker/index.ts`
- changed: `worker/seo.test.mjs`
- changed: `worker/seo.ts`
- new: `public/assets/designs/sm/`
- new: `public/assets/journal/`
- new: `public/assets/rooms/`
- new: `public/favicon.svg`
- new: `src/catalog/content.test.ts`
- new: `src/catalog/editorial.ts`
- new: `src/components/ContentPages.tsx`
- new: `src/components/ParallaxRoom.tsx`
- new: `src/data/collections.ts`
- new: `src/data/journal.ts`
- new: `src/data/journalArticles.ts`
- new: `src/gallery/plainClick.ts`
- new: `src/gallery/rear.ts`
- new: `src/gallery/rooms.ts`
- new: `src/utils/delivery.test.ts`
- new: `src/utils/delivery.ts`
- new: `tools/build-rooms.mjs`
