# Adding designs to the shop

1. **Entry.** Add one object to the end of `DESIGNS` in `src/catalog/storeDesigns.ts`: name (four words, 28 characters at most), address, subject, description, search title and description, picture description, and a traditional association where the subject has one. The catalogue record, the product page and the search listing are built from it. Prices and sizes follow from `family` and the price list in admin.
2. **Pictures.** `python3 tools/make_product_mockups.py <slug> <artwork file>` (needs numpy and Pillow) writes the artwork, its small copy, the three-quarter view, two studio views and two rooms. The slug is the entry's key plus `-canvas`. Camera, shadows and rooms are the same as for the first 18 products. `--check` compares with them.
3. **Shelf and collections.** Every artwork stands on exactly one shelf, its `category`: Gods, Divine art, Zodiac, Nature, Modern art or Love. Beside that, add the slug to every theme page it belongs to in `src/data/collections.ts`. A test fails if an artwork is in no collection.
4. **Counts.** `src/utils/commerceRules.test.ts` and `ON_SALE` in `checks/homepage-browser.mjs` state how many products there are.

## The Store Design Collection (26 December 2026)

52 design pages in the owner's PDF: 17 were already on sale, one page is a duplicate, and the other 34 pages hold 40 pictures. All 40 are on sale. *King and Knight* (a photograph) and *Pagoda in Spring* (in the manner of a Japanese print) are not designs of the studio: the owner confirmed on 26 December 2026 that both are free to use and that they hold the rights to sell them. They carry `freeToUse`, so the catalogue does not call them in-house work.

The PDF pictures are 1024 to 1536 pixels wide. That is right for the website and too small for printing: the print files have to come from the owner's originals.

Suppliers: for these designs 20 x 30 is set to the canvas supplier, as the owner has that size made mostly there, so it can be ordered without a Qikink code. **Still to do together with the owner:** Qikink codes for the new designs, and moving 8 x 12 and 16 x 20 to Qikink for the whole catalogue. The code (`makeCanvasVariants` in `src/catalog/canvasOptions.ts`) still names the outside supplier for those two sizes and Qikink for 20 x 30.
