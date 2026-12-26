# Prices

Every canvas has two amounts per size and finish: the **price** (what the customer pays, delivery included) and the **MRP**, shown crossed out beside it with the discount. The list is `DEFAULT_PRICING` in `src/catalog/pricing.ts` until the owner publishes one under admin, Pricing. A published list is stored in the database and needs no deploy.

MRP to price, in rupees:

| Size | Stretched | Box frame | Floater frame |
|---|---|---|---|
| 8 x 12 | 999 to 849 | | |
| 16 x 20 | 1,999 to 1,699 | | |
| 20 x 30, 30 x 20 | 4,099 to 3,499 | 5,999 to 4,799 | 7,799 to 6,499 |
| 24 x 36, 36 x 24 | **6,999 to 5,999** | **9,999 to 7,999** | **12,000 to 9,999** |
| 18 x 18 | 2,899 to 2,499 | 4,199 to 3,399 | 5,299 to 4,399 |
| 24 x 24 | 4,199 to 3,599 | 5,999 to 4,799 | 7,799 to 6,499 |
| 36 x 36 | 10,499 to **8,999** | 12,499 to **9,999** | 13,199 to **10,999** |

Bold amounts were set by the owner on 26 December 2026. The others follow from them: the same discount per finish (about 14, 20 and 17 percent), black, gold and white frames alike, and at least 60 percent left after making, delivery and payment costs where those are known. The making costs of 8 x 12 and 16 x 20 are still empty in admin.

- An artwork can have a price of its own for an option (admin, Artworks). The MRP is shown beside it only while it is higher.
- Checkout charges the price on the page. It also applies the best **listed and active** coupon by itself, on top of the discount from MRP. That is why NEWYEAR10, NEWYEAR20 and NEWYEAR30 were switched off when the discount moved into the prices (schema version 7, `moveDiscountIntoPrices` in `worker/store.ts`): with NEWYEAR30 on, a 9,999 floater would cost 6,999.
- The crossed-out MRP is one component, `src/components/Mrp.tsx`, with its own small style file.
