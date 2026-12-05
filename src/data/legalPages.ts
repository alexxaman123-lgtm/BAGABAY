export type InfoPageSlug =
  | 'privacy-policy'
  | 'terms-and-conditions'
  | 'shipping-policy'
  | 'refund-policy'
  | 'about-us'
  | 'faq'
  | 'contact-us';

export interface PolicySection {
  heading: string;
  paragraphs: string[];
  bullets?: string[];
}

export interface InfoPageMeta {
  slug: InfoPageSlug;
  path: `/${InfoPageSlug}`;
  navLabel: string;
  group: 'legal' | 'company';
  kicker: string;
  title: string;
  subtitle: string;
  lastUpdated: string;
  summaryPoints: string[];
  sections: PolicySection[];
}

export interface FaqItem {
  id: string;
  category: 'Artwork & Quality' | 'Shipping & Delivery' | 'Orders & Refunds';
  question: string;
  answer: string;
}

export const STORE_LEGAL_ENTITY = {
  brandName: 'BagaBay',
  websiteUrl: 'https://bagabay.com',
  supportEmail: 'hello@bagabay.in',
  grievanceEmail: 'hello@bagabay.in',
  instagramHandle: '@bagabay.in',
  instagramUrl: 'https://instagram.com/bagabay.in',
  supportHours: 'Monday to Saturday, 10:00 AM – 7:00 PM IST',
  responseSla: 'Within 24 business hours',
  country: 'India',
  lastUpdated: 'December 2026',
};

export const INFO_PAGES: Record<InfoPageSlug, InfoPageMeta> = {
  'privacy-policy': {
    slug: 'privacy-policy',
    path: '/privacy-policy',
    navLabel: 'Privacy Policy',
    group: 'legal',
    kicker: 'Legal & Data Protection',
    title: 'Privacy Policy',
    subtitle:
      'How BagaBay collects, uses, safeguards, and respects your personal information across India.',
    lastUpdated: STORE_LEGAL_ENTITY.lastUpdated,
    summaryPoints: [
      'We only collect details strictly needed to craft, ship, and support your canvas order.',
      'Payment card and UPI credentials are never stored on BagaBay servers.',
      'We never sell, rent, or trade your personal contact information to third parties.',
    ],
    sections: [
      {
        heading: '01. Information We Collect',
        paragraphs: [
          'When you browse BagaBay (bagabay.com), place an order, look up an order status, or contact our support team, we collect only the information required to fulfill your request reliably.',
        ],
        bullets: [
          'Contact & Delivery Details: Full name, email address, 10-digit Indian mobile number, complete shipping address, city, state, and 6-digit PIN code.',
          'Order Information: Selected stretched canvas artworks, sizes (8×12", 16×20", or 20×30"), quantities, order number, and payment method (Prepaid or Cash on Delivery).',
          'Browser Preferences: Saved wishlist selections stored locally on your own device via browser storage so your favorite artworks remain accessible between visits.',
        ],
      },
      {
        heading: '02. How We Use Your Information',
        paragraphs: [
          'Your personal data is processed strictly for legitimate e-commerce operations and customer communication:',
        ],
        bullets: [
          'Printing, hand-stretching, packing, and dispatching your custom canvas orders across India.',
          'Sending order confirmations, shipping updates, delivery alerts, and Cash on Delivery (COD) verification messages.',
          'Verifying ownership when you check your order status or request a 7-day damage replacement or refund.',
          'Preventing fraudulent orders, unauthorized account access, and payment abuse.',
        ],
      },
      {
        heading: '03. Payment Security',
        paragraphs: [
          'All prepaid transactions (UPI, Credit/Debit Cards, NetBanking, and Wallets) are encrypted in transit via HTTPS/TLS and processed through PCI-DSS compliant Indian payment gateway partners. BagaBay does not collect, view, or store your full card number, CVV, bank credentials, or UPI PIN.',
        ],
      },
      {
        heading: '04. Sharing with Trusted Fulfillment Partners',
        paragraphs: [
          'We do not sell or monetize customer data. We share strictly necessary delivery details only with vetted operational partners under confidentiality obligations:',
        ],
        bullets: [
          'Studio & Print Fulfillment Partners: To produce, quality-check, and pack your gallery-wrapped stretched canvases.',
          'Courier & Logistics Carriers: To deliver parcels to your doorstep and provide shipment tracking across Indian PIN codes.',
          'Legal & Regulatory Authorities: Only when required by applicable Indian law, court order, or valid governmental request.',
        ],
      },
      {
        heading: '05. Cookies & Local Storage',
        paragraphs: [
          'BagaBay uses essential browser storage to keep your shopping bag and saved wishlist intact while you explore the collection. You may clear browser storage or disable cookies in your browser settings at any time without blocking storefront browsing.',
        ],
      },
      {
        heading: '06. Data Retention & Your Rights (DPDP Act, 2023)',
        paragraphs: [
          'We retain order and invoicing records for the duration required under Indian tax, accounting, and consumer protection regulations. In accordance with India’s Digital Personal Data Protection Act, 2023 (DPDP Act), you have the right to request access to, correction of, or erasure of your personal data, or to withdraw consent for promotional messages.',
          `To exercise any privacy right or contact our Grievance Officer, email ${STORE_LEGAL_ENTITY.supportEmail} with the subject line "Privacy Request" and your order email or mobile number. We respond within 24 business hours and resolve formal grievances within statutory timelines.`,
        ],
      },
    ],
  },

  'terms-and-conditions': {
    slug: 'terms-and-conditions',
    path: '/terms-and-conditions',
    navLabel: 'Terms & Conditions',
    group: 'legal',
    kicker: 'Storefront Agreement',
    title: 'Terms & Conditions',
    subtitle:
      'Clear terms governing your use of BagaBay, original artwork purchases, pricing, and intellectual property.',
    lastUpdated: STORE_LEGAL_ENTITY.lastUpdated,
    summaryPoints: [
      'All prices are listed in Indian Rupees (INR) inclusive of applicable taxes.',
      'Automatic bundle savings (5%, 10%, and 15% off) apply directly in your cart.',
      'All BagaBay artworks and mockups are protected original intellectual property.',
    ],
    sections: [
      {
        heading: '01. Acceptance of Terms',
        paragraphs: [
          'By accessing or purchasing from BagaBay (bagabay.com), you agree to be bound by these Terms & Conditions along with our Privacy Policy, Shipping Policy, and Refund & Cancellation Policy. You confirm that you are at least 18 years old or accessing the storefront under the supervision of a parent or legal guardian.',
        ],
      },
      {
        heading: '02. Products, Craftsmanship & Natural Variations',
        paragraphs: [
          'Every BagaBay wall art piece is crafted as a 380 GSM archival gallery-wrapped stretched canvas mounted over a sleek 0.75-inch solid kiln-dried pinewood frame with the artwork wrapped continuously around the sides and delivered ready to hang.',
          'While we calibrate our studio mockups and displays carefully, minor variations in color tone or natural canvas weave may occur due to differences in individual device screens and hand-stretching craftsmanship. Dimensions may carry a standard handcrafted tolerance of ±0.25 inches.',
        ],
      },
      {
        heading: '03. Pricing, Auto-Discounts & Payments',
        paragraphs: [
          'All listed prices are in Indian Rupees (₹ / INR) and are inclusive of applicable GST unless otherwise stated. BagaBay reserves the right to adjust pricing or promotional offers prior to order confirmation.',
        ],
        bullets: [
          'Progressive Cart Discounts: 5% off on orders above ₹999, 10% off on orders above ₹1,499, and 15% off on orders above ₹2,500 apply automatically at checkout without coupon codes.',
          'Shipping Charges: Free pan-India delivery on orders above ₹1,499; flat ₹99 standard shipping on orders below ₹1,499.',
          'Payment Modes: We accept Prepaid online payments and Cash on Delivery (COD) across serviceable Indian PIN codes. BagaBay reserves the right to verify COD orders via phone or SMS before studio dispatch.',
        ],
      },
      {
        heading: '04. Order Confirmation & Right to Cancel',
        paragraphs: [
          'Receipt of an order confirmation signifies that your order request has been logged. We reserve the right to decline or cancel an order in cases of non-serviceable PIN codes, suspected fraudulent activity, repeated COD refusal history, or inadvertent pricing errors — in which case any prepaid amount is refunded in full within 5–7 business days.',
        ],
      },
      {
        heading: '05. Intellectual Property & Copyright',
        paragraphs: [
          'All original artworks, illustrations, stretched-canvas designs, photography, logos, brand copy, and visual assets displayed on BagaBay are the exclusive intellectual property of BagaBay and its in-house creators. Purchasing a physical stretched canvas grants you personal display rights for that physical artwork only; commercial reproduction, digital scanning, reselling, or derivative distribution without written permission is strictly prohibited.',
        ],
      },
      {
        heading: '06. Limitation of Liability & Governing Law',
        paragraphs: [
          'To the maximum extent permitted by law, BagaBay’s total liability for any claim relating to an order shall not exceed the purchase amount paid by you for that order. We are not liable for courier delays caused by force majeure events such as extreme weather, natural calamities, public strikes, or regulatory restrictions.',
          'These Terms & Conditions are governed by and construed in accordance with the laws of India. Any disputes arising under these terms shall be subject to the exclusive jurisdiction of the competent courts in India.',
        ],
      },
    ],
  },

  'shipping-policy': {
    slug: 'shipping-policy',
    path: '/shipping-policy',
    navLabel: 'Shipping Policy',
    group: 'legal',
    kicker: 'Pan-India Dispatch & Logistics',
    title: 'Shipping & Delivery Policy',
    subtitle:
      'Made-to-order stretched canvases packed with gallery-grade protection and delivered across India.',
    lastUpdated: STORE_LEGAL_ENTITY.lastUpdated,
    summaryPoints: [
      'Free pan-India shipping on orders above ₹1,499 (₹99 flat below ₹1,499).',
      'Printed, hand-stretched, and dispatched within 48 business hours.',
      'Delivered in 3–5 business days (metros) and 5–7 business days (rest of India).',
    ],
    sections: [
      {
        heading: '01. Studio Processing & Dispatch Time',
        paragraphs: [
          'Each BagaBay stretched canvas is printed to order on 380 GSM archival canvas, hand-stretched onto a sleek 0.75-inch solid pinewood stretcher frame, inspected for crisp corner folds, and dispatched within 48 business hours (2 business days) of order confirmation, excluding Sundays and national public holidays.',
        ],
      },
      {
        heading: '02. Estimated Delivery Timelines Across India',
        paragraphs: [
          'Once handed over to our trusted national courier partners, typical transit times are:',
        ],
        bullets: [
          'Major Metro Cities (Mumbai, Delhi NCR, Bengaluru, Hyderabad, Pune, Chennai, Kolkata, Ahmedabad): 3–5 business days.',
          'Tier-2 & Tier-3 Cities across India: 5–7 business days.',
          'Remote or North-East / Island PIN Codes: 7–10 business days depending on local carrier connectivity.',
        ],
      },
      {
        heading: '03. Shipping Charges',
        paragraphs: [
          'We keep shipping straightforward with zero hidden handling fees:',
        ],
        bullets: [
          'Orders above ₹1,499: FREE pan-India shipping.',
          'Orders below ₹1,499: Flat ₹99 shipping charge across India.',
          'Both Prepaid and Cash on Delivery (COD) orders qualify for the same transparent shipping rates.',
        ],
      },
      {
        heading: '04. Protective Art Packaging',
        paragraphs: [
          'Every stretched canvas is wrapped in a moisture-resistant protective sleeve, cushioned with reinforced corner protectors and multi-layer bubble cushioning, and sealed inside a rigid heavy-duty corrugated art box engineered to arrive wall-ready.',
        ],
      },
      {
        heading: '05. Order Tracking & Delivery Attempts',
        paragraphs: [
          'As soon as your canvas leaves our studio, tracking details are emailed to your checkout email address. You can also check real-time status anytime using the "Track an Order" drawer with your BagaBay Order Number and email/phone.',
          'Courier partners make up to 3 delivery attempts. Please ensure your 10-digit mobile number and complete address with PIN code are accurate at checkout. If a parcel returns to origin (RTO) due to an incorrect address or unanswered delivery attempts, we can arrange re-dispatch upon confirmation of updated address details.',
        ],
      },
    ],
  },

  'refund-policy': {
    slug: 'refund-policy',
    path: '/refund-policy',
    navLabel: 'Refund & Cancellation Policy',
    group: 'legal',
    kicker: '7-Day Damage Protection',
    title: 'Refund, Return & Cancellation Policy',
    subtitle:
      'Hassle-free 7-day replacements for damaged or defective deliveries, clear cancellation windows, and transparent refund timelines.',
    lastUpdated: STORE_LEGAL_ENTITY.lastUpdated,
    summaryPoints: [
      '7-day free replacement or full refund for transit damage, print defects, or wrong items.',
      'Free cancellation within 6 hours of ordering before custom studio printing begins.',
      'Approved refunds settle in 5–7 business days to your original payment method or UPI/bank.',
    ],
    sections: [
      {
        heading: '01. 7-Day Damage & Defect Replacement Guarantee',
        paragraphs: [
          'Your wall art should arrive spotless. If your BagaBay stretched canvas arrives with transit damage, frame breakage, a printing defect, or if you received the wrong artwork or size, we will arrange a free priority replacement or full refund.',
        ],
        bullets: [
          `Report Window: Email ${STORE_LEGAL_ENTITY.supportEmail} within 7 calendar days of delivery.`,
          'Verification Proof: Attach your Order Number along with 2–3 clear photos (or a brief unboxing video) showing the outer shipping box and the affected canvas area.',
          'Fast Resolution: Once verified (typically within 24 business hours), we dispatch a brand-new replacement at zero extra cost or initiate your refund.',
        ],
      },
      {
        heading: '02. Made-to-Order Return Policy',
        paragraphs: [
          'Because every BagaBay canvas is individually printed and hand-stretched to order in your selected size (8×12", 16×20", or 20×30"), we do not accept general returns or exchanges for change of mind or incorrect size selection once the order has been dispatched. Please review the centimeter dimensions listed on every product card before placing your order.',
        ],
      },
      {
        heading: '03. Order Cancellation Policy',
        paragraphs: [
          'You may request a full cancellation free of charge within 6 hours of placing your order, provided your artwork has not yet entered studio printing or been handed to the courier.',
          `To cancel, email ${STORE_LEGAL_ENTITY.supportEmail} with your Order Number and "Cancel Order" in the subject line. Orders that have already entered production or shipped cannot be cancelled.`,
        ],
      },
      {
        heading: '04. Refund Processing Timelines',
        paragraphs: [
          'Once a cancellation or damaged-item refund is approved, refunds are processed smoothly:',
        ],
        bullets: [
          'Prepaid Orders (UPI, Cards, NetBanking): Credited back to the original payment source within 5–7 business days (subject to your bank’s clearing cycle).',
          'Cash on Delivery (COD) Orders: Transferred directly via UPI or NEFT bank transfer within 5–7 business days after you confirm your UPI ID or bank details via email.',
        ],
      },
    ],
  },

  'about-us': {
    slug: 'about-us',
    path: '/about-us',
    navLabel: 'About Us',
    group: 'company',
    kicker: 'Our Story & Craft',
    title: 'About BagaBay',
    subtitle:
      'Good vibes. Great walls. An in-house Indian art studio crafting gallery-wrapped devotional, Vastu, and cosmic stretched canvases.',
    lastUpdated: STORE_LEGAL_ENTITY.lastUpdated,
    summaryPoints: [
      '100% original in-house astrological, devotional, and contemporary Indian artworks.',
      '380 GSM archival matte canvas hand-stretched over sleek 0.75" solid pinewood frames.',
      'Continuous side-wrapped edges delivered ready to hang across India.',
    ],
    sections: [
      {
        heading: '01. Why We Started BagaBay',
        paragraphs: [
          'Modern Indian homes deserve wall art that feels deeply rooted in culture, devotion, and Vastu symbolism — without looking dated or mass-produced. BagaBay was created to bridge timeless sacred iconography with clean contemporary gallery presentation.',
          'From serene portraits of Mahadev, Shri Ganesha, Maa Lakshmi, and Shri Krishna to auspicious Vastu Seven Horses, Sacred Kashi Ghats, Madhubani folk motifs, and modern meditative ink studies, every edition in our 18-piece collection is curated and finished in-house.',
        ],
      },
      {
        heading: '02. Gallery-Wrapped Craftsmanship',
        paragraphs: [
          'We skip flimsy paper prints and plastic frames in favor of tactile, ready-to-hang stretched canvases engineered to anchor real living rooms, foyers, bedrooms, and workspaces:',
        ],
        bullets: [
          'Heavyweight 380 GSM Archival Canvas: Rich pigment fidelity, crisp line detail, and a soft anti-glare matte finish that looks luminous under both daylight and warm evening lamps.',
          'Sleek 0.75" Kiln-Dried Pinewood Stretcher Bars: Precision-milled lightweight solid wood that stays warp-resistant and sits close and architectural against modern walls.',
          'Continuous Gallery-Wrapped Edges: Every artwork wraps seamlessly around the slim sides with clean folded corners — zero external frame needed.',
        ],
      },
      {
        heading: '03. Designed for Effortless Gifting & Spaces',
        paragraphs: [
          'Whether you are elevating a new apartment, energizing an east-facing workspace with Vastu artwork, or gifting an auspicious housewarming canvas, BagaBay pairs straightforward online ordering (Prepaid & COD, automatic bundle tiers up to 15% off) with 48-hour dispatch and pan-India delivery.',
        ],
      },
    ],
  },

  faq: {
    slug: 'faq',
    path: '/faq',
    navLabel: 'FAQ',
    group: 'company',
    kicker: 'Help Center',
    title: 'Frequently Asked Questions',
    subtitle:
      'Everything you need to know about our stretched canvas materials, sizing, automatic discounts, shipping, and replacements.',
    lastUpdated: STORE_LEGAL_ENTITY.lastUpdated,
    summaryPoints: [
      'Ready to hang right out of the box — no extra framing required.',
      'Available in 3 proportions: 8×12", 16×20", and 20×30".',
      'Automatic 5% / 10% / 15% cart discounts plus free shipping above ₹1,499.',
    ],
    sections: [],
  },

  'contact-us': {
    slug: 'contact-us',
    path: '/contact-us',
    navLabel: 'Contact Us',
    group: 'company',
    kicker: 'Studio Support & Grievance Desk',
    title: 'Contact BagaBay',
    subtitle:
      'Need help picking a canvas size, tracking an order, or reporting a transit issue? Our team responds within 24 business hours.',
    lastUpdated: STORE_LEGAL_ENTITY.lastUpdated,
    summaryPoints: [
      `Email support: ${STORE_LEGAL_ENTITY.supportEmail}`,
      `Support hours: ${STORE_LEGAL_ENTITY.supportHours}`,
      'Dedicated Grievance Redressal Officer under India Consumer Protection (E-Commerce) Rules, 2020.',
    ],
    sections: [
      {
        heading: 'Grievance Redressal Notice',
        paragraphs: [
          `In compliance with the Consumer Protection (E-Commerce) Rules, 2020 and the Information Technology Act, 2000, any formal customer grievance or data-protection query may be addressed to our Grievance Officer at ${STORE_LEGAL_ENTITY.grievanceEmail}.`,
          'All complaints are acknowledged within 48 hours and resolved within 15–30 days in accordance with Indian regulatory guidelines. Please include your Order Number and registered mobile number for fastest resolution.',
        ],
      },
    ],
  },
};

export const INFO_PAGE_LIST: InfoPageMeta[] = [
  INFO_PAGES['privacy-policy'],
  INFO_PAGES['terms-and-conditions'],
  INFO_PAGES['shipping-policy'],
  INFO_PAGES['refund-policy'],
  INFO_PAGES['about-us'],
  INFO_PAGES['faq'],
  INFO_PAGES['contact-us'],
];

export const FAQ_ITEMS: FaqItem[] = [
  {
    id: 'canvas-material',
    category: 'Artwork & Quality',
    question: 'Are BagaBay artworks paper prints or real stretched canvases?',
    answer:
      'Every BagaBay piece is a genuine 380 GSM archival matte stretched canvas hand-wrapped around a sleek 0.75-inch solid kiln-dried pinewood frame. The design extends seamlessly around the slim edges, and each canvas arrives ready to hang out of the box — no extra framing needed.',
  },
  {
    id: 'canvas-sizes',
    category: 'Artwork & Quality',
    question: 'Which canvas sizes are available and how do I choose?',
    answer:
      'Every artwork is available in three sizes: 8×12 in (20.3 × 30.5 cm — ideal for bedside tables, study desks, and gallery walls), 16×20 in (40.6 × 50.8 cm — great for bedrooms, pooja rooms, and accent walls), and 20×30 in (50.8 × 76.2 cm — our statement centerpiece size above sofas and credenzas).',
  },
  {
    id: 'canvas-care',
    category: 'Artwork & Quality',
    question: 'How do I clean and maintain my stretched canvas?',
    answer:
      'Gently dust the surface with a dry, soft microfiber cloth. Avoid wet sprays, glass cleaners, or direct prolonged sunlight so the archival pigments stay crisp and vibrant for years.',
  },
  {
    id: 'discounts-shipping',
    category: 'Shipping & Delivery',
    question: 'How do the automatic cart discounts and free shipping work?',
    answer:
      'Discounts unlock automatically in your cart with zero coupon codes: get 5% off above ₹999, 10% off above ₹1,499, and 15% off above ₹2,500. Pan-India shipping is completely free on orders above ₹1,499 (flat ₹99 below ₹1,499).',
  },
  {
    id: 'delivery-time',
    category: 'Shipping & Delivery',
    question: 'How fast will my order arrive across India?',
    answer:
      'Your canvas is printed, stretched, quality-checked, and dispatched within 48 business hours. Delivery typically takes 3–5 business days for metro cities and 5–7 business days for the rest of India.',
  },
  {
    id: 'cod-prepaid',
    category: 'Orders & Refunds',
    question: 'Do you offer Cash on Delivery (COD) as well as UPI / Cards?',
    answer:
      'Yes. You can pay online via Prepaid checkout or choose Cash on Delivery (COD) across serviceable Indian PIN codes directly inside our one-step express checkout drawer.',
  },
  {
    id: 'damaged-parcel',
    category: 'Orders & Refunds',
    question: 'What if my canvas arrives damaged during shipping?',
    answer:
      'You are covered by our 7-Day Damage & Defect Replacement Guarantee. Email hello@bagabay.in within 7 days of delivery with your Order Number and photos of the package/artwork, and we will ship a free replacement or process a full refund within 5–7 business days.',
  },
  {
    id: 'cancel-order',
    category: 'Orders & Refunds',
    question: 'Can I cancel or modify my order after placing it?',
    answer:
      'Yes — orders can be cancelled or updated free of charge within 6 hours of purchase (before custom studio printing begins) by emailing hello@bagabay.in with your Order Number.',
  },
];

const ROUTE_ALIASES: Record<string, InfoPageSlug> = {
  '/privacy-policy': 'privacy-policy',
  '/privacy': 'privacy-policy',
  '/terms-and-conditions': 'terms-and-conditions',
  '/terms': 'terms-and-conditions',
  '/terms-of-service': 'terms-and-conditions',
  '/shipping-policy': 'shipping-policy',
  '/shipping': 'shipping-policy',
  '/refund-policy': 'refund-policy',
  '/refund-and-cancellation-policy': 'refund-policy',
  '/returns': 'refund-policy',
  '/return-policy': 'refund-policy',
  '/cancellation-policy': 'refund-policy',
  '/about-us': 'about-us',
  '/about': 'about-us',
  '/faq': 'faq',
  '/faqs': 'faq',
  '/contact-us': 'contact-us',
  '/contact': 'contact-us',
};

export function resolveInfoPageFromPath(pathname: string): InfoPageSlug | null {
  const normalized = pathname.trim().toLowerCase().replace(/\/+$/, '') || '/';
  return ROUTE_ALIASES[normalized] ?? null;
}
