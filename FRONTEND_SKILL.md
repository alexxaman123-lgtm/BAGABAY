# BagaBay — Storefront Design System

## Brand Personality
Jolly, witty, bold, playful, artistic, and memorable — a modern D2C astrological wall artwork brand pairing expressive mixed typography with a disciplined 4-color palette and interactive celestial motion.

## Strict 4-Color Palette
| Token | Hex | Role |
|---|---|---|
| `--bb-black` | `#0A0A0C` | Primary page background ground (`#141418` subtle dark surface; crisp white `#FFFFFF` ink for readable body copy) |
| `--bb-yellow` | `#FFDA24` | Primary Color 1 — Solar Yellow (Slide 1, CTAs, highlights, drawer headers) |
| `--bb-red` | `#EF302B` | Primary Color 2 — Cosmic Red (Slide 2, add-to-cart / checkout actions, bold accents) |
| `--bb-purple` | `#7C3AED` | Primary Color 3 — Cosmic Purple (Slide 3, Vanta.js interactive banner, announcement strip, active badges) |

## Typography System (Mixed Upright + Editorial Italic)
- **Bricolage Grotesque (600–800)**: Bold upright headline lead phrases.
- **Fraunces Italic (500–600)**: Expressive editorial serif italic secondary phrases paired via `<MixedHeadline />`.
- **Space Grotesk (400–700)**: Navigation, body copy, product names, tabular INR pricing, and buttons.

## Motion Architecture
- **Shopify-Style Right-to-Left Top Hero Carousel (`TopHeroCarousel`)**: Full-width horizontal sliding track (`translate3d`) gliding smoothly from right to left with blank image canvases ready for realistic user photography.
- **Mid-Page Editorial Slideshow (`HeroSlideshow`)**: 3-slide Yellow / Red / Purple showcase moved into the middle of the page with GSAP right-to-left transitions and blank image slots.
- **GSAP + `@gsap/react` + `ScrollTrigger`**: Masked upright/italic headline reveals (`MixedHeadline`), seamless brand marquee (`BrandMarquee`), floating SVG doodles, magnetic desktop CTAs (`MagneticButton`), and playful mobile drawer stagger.
- **Lenis**: Smooth desktop wheel scrolling synchronized to `gsap.ticker` on `(pointer: fine)` only; native touch scroll preserved on mobile and disabled on `/admin`.
- **Vanta.js + Three.js (`VantaBackground`)**: Dynamically lazy-loaded interactive `vanta.net` WebGL canvas (Yellow `#FFDA24` lines on Purple `#7C3AED` field) behind the compact cosmic brand banner with SVG constellation fallback.

## Homepage Architecture
1. **Section A**: Rotating Purple announcement strip + sticky single-row Black navigation.
2. **Section B (Top)**: Full-width Shopify-style horizontal right-to-left hero banner slideshow (`TopHeroCarousel`) with blank image canvases.
3. **Section C**: Compact animated Black brand marquee with Yellow, Red, and Purple stars.
4. **Section D**: Single horizontal swipeable `What's your sign?` 12-sign strip on Black ground.
5. **Section E (Middle)**: 3-slide Yellow / Red / Purple color-blocked editorial slideshow (`HeroSlideshow`) with blank image frames.
6. **Section F**: Featured Artworks on Black ground (max 4 items, 2-column mobile grid, image + title + INR price only).
7. **Section G**: Compact Vanta.js Purple + Yellow cosmic brand banner (`The universe called. Your walls need an upgrade.`).
8. **Section H**: Compact Black footer with collapsible mobile accordions.
