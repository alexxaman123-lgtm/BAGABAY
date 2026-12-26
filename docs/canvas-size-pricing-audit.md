# Canvas size and pricing audit

The prices below were proposals. The current list is in [prices.md](prices.md).

Source: original artwork WebP headers in `public/assets/designs`, all 18 seed catalog products. These are pixel dimensions, not fulfillment sizes.

| Artwork slug | Native width × height | Size family |
|---|---:|---|
| mahadev-dhyana-stretched-canvas | 613 × 857 | Portrait |
| seven-white-horses-golden-sunset-canvas | 882 × 586 | Landscape |
| shri-siddhivinayak-floral-canvas | 618 × 865 | Portrait |
| shri-krishna-makhan-lotus-canvas | 613 × 857 | Portrait |
| sacred-kashi-ghats-sunrise-canvas | 887 × 590 | Landscape |
| serene-marble-buddha-mandala-canvas | 613 × 857 | Portrait |
| surya-dev-madhubani-chariot-canvas | 618 × 865 | Portrait |
| seven-galloping-horses-crimson-sun-canvas | 883 × 586 | Landscape |
| seven-horses-ocean-dawn-canvas | 883 × 586 | Landscape |
| gaja-lakshmi-royal-abundance-canvas | 942 × 942 | Square |
| maa-saraswati-veena-swan-canvas | 618 × 864 | Portrait |
| sacred-lotus-river-yantra-rays-canvas | 886 × 587 | Landscape |
| neem-karoli-baba-kainchi-dham-canvas | 942 × 942 | Square |
| pichwai-kamdhenu-cow-lotus-canvas | 942 × 942 | Square |
| royal-folk-red-elephant-trees-canvas | 889 × 591 | Landscape |
| madhubani-twin-peacocks-lotus-canvas | 890 × 592 | Landscape |
| kundalini-awakening-ink-meditation-canvas | 612 × 857 | Portrait |
| dual-reflections-cubist-portrait-canvas | 613 × 857 | Portrait |

Square family: 18×18, 24×24, 36×36. Rectangular family: 20×30, 24×36 (reverse display orientation for landscape). The portrait originals are approximately 5:7; approve the 2:3 crop/edge extension and production-resolution source files before printing. These storefront images are not sufficient evidence of print-ready resolution.

## Proposed stretched canvas pricing (INR, delivery included)

| Size | Production | Delivery estimate | Landed cost | List price | Margin before fees/tax | Margin after current automatic discount |
|---|---:|---:|---:|---:|---:|---:|
| 18×18 | 350 | 200 | 550 | 1499 | 63.3% | 59.2% |
| 24×24 | 640 | 250 | 890 | 1999 | 55.5% | 50.5% |
| 36×36 | 1440 | 500 | 1940 | 3999 | 51.5% | 42.9% |
| 20×30 | 668 | 300 | 968 | 2999 | 67.7% | 62.0% |
| 24×36 | 960 | 400 | 1360 | 3999 | 66.0% | 60.0% |

18×18 and 24×24 shipping are assumptions. The overwritten 20×30 supplier cost needs confirmation. 36×36 at ₹4,999 gives 61.2% before discount and 54.3% after discount, before fees/taxes. Current automatic discounts are 5/10/15% at ₹999/1499/2500; multi-item orders may trigger higher tiers. Contribution margins exclude GST, payment processing, returns and marketing.

## Before publishing new sizes and prices

- Verify the exact live Qikink store SKU, print source, availability, orientation, and actual delivery cost for each of the 39 intended variants (3 square products × 3 sizes + 15 rectangles × 2 sizes). Do not fabricate SKU identifiers.
- Replace the hard-coded legacy size union, product variant schema/validation, storefront selectors, admin variant editor, checkout validation, fulfillment mapping, and any other fixed-size assumptions together; support historical orders without rewriting them.
- Migrate persisted Cloudflare D1 product overrides, not just the seed catalog. Preserve IDs, custom media, and existing order history.
- Verify checkout amount, Razorpay and Qikink fulfillment end-to-end; audit discount policy against the 50% margin goal.
- No live catalog/price/discount changes are included in this carousel PR. The proposed numbers are not approved fulfillment mappings.
