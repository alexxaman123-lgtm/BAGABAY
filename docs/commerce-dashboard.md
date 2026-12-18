# BagaBay CRM

Use [Store admin](https://bagabay.com/admin) with the existing owner or staff account. Settings for tracking, shipping and search listings require the owner.

## Reading the dashboard

Select a metric to change the graph. Compare overlays the same number of previous days. Dates use India time. Export downloads a CSV of the selected period by day, week or month. The time-series customer counts are distinct within each bucket. The headline counts distinct buyers across the full period.

Orders excludes tests. Revenue is the total of verified paid Razorpay orders, before any separately recorded refunds. Average order value divides this revenue by paid orders. Regional reports use shipping state or city. Customer share attributes each normalized email once, to its earliest paid order within the selected period. Use Paid orders or Revenue for other denominators. Select a segment or row to inspect the matching orders.

Sources are coarse channels from consented campaign tags and referring sites. Use campaign links such as `https://bagabay.com/shop?utm_source=instagram`. Untagged visits with no external referrer count as Direct. History without attribution and shoppers who decline optional analytics appear as Unknown. The report covers paying customers. It cannot measure visitor traffic or the ad platform's attribution window.

## Tracking

Open Integrations. Enter the numeric Meta Pixel ID from Events Manager or a GA4 measurement ID starting with G-. Switch on the corresponding service and save. Check the next opted-in visit with the provider's test tools. The storefront reads settings on page load and sends page views and confirmed purchases. Visitors can change consent on the privacy policy page.

## Shipping

1. Add a dedicated Shiprocket API user's email and password to the production Worker as encrypted secrets named `SHIPROCKET_API_EMAIL` and `SHIPROCKET_API_PASSWORD`. Keep credentials out of chat and the repository.
2. In Integrations, run Test connection. This checks authentication only. Check the exact saved pickup name against Shiprocket.
3. Enter the packed parcel length, breadth and height in centimetres and weight in kilograms. The automation uses **one parcel profile for every eligible order**, including multi-item orders. Leave automation off if you need individual measurements.
4. Switch on automatic creation and save. The existing ten-minute scheduler checks orders after the six-hour cancellation window. Only new, verified prepaid supplier-only orders qualify. Historical orders, Qikink items, mixed orders, recorded refunds, cancelled orders and shipments with tracking are excluded. Turning off stops new handoffs. Re-enabling starts a new activation window.
5. Check Fulfilment and the order detail for Shiprocket references. Assign a courier and arrange pickup in Shiprocket. Record the carrier and tracking number in the CRM. For failed or uncertain handoffs, look up the store order number in Shiprocket before any manual action. A CRM cancellation does not cancel an external shipping order.

The production Cloudflare Worker stores these settings separately from catalogue restores. Site history records changes without provider credentials. The local Express demonstration server does not supply the production integrations.

## Search listings

Open SEO, choose a page, and select Edit listing. Review the preview and publish the title and description. Restore default removes that page's override. Title and description length hints are editorial guidance. Indexing and the actual displayed snippet are determined by search engines.
