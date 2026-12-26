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
  effectiveDate?: string;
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
  supportEmail: 'hello@bagabay.com',
  grievanceEmail: 'hello@bagabay.com',
  instagramHandle: '@bagabay.in',
  instagramUrl: 'https://instagram.com/bagabay.in',
  supportHours: 'Monday to Saturday, 10:00 AM – 7:00 PM IST',
  responseSla: 'Within 24 business hours',
  country: 'India',
  lastUpdated: 'December 2026',
};

const POLICY_EFFECTIVE_DATE = '6 December 2026';
/** The same date for machines (sitemap lastmod). Change both together. */
export const POLICY_EFFECTIVE_ISO = '2026-12-06';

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
    effectiveDate: POLICY_EFFECTIVE_DATE,
    summaryPoints: [
      'We use contact and delivery details to fulfill orders and respond to support requests.',
      'Payment card and UPI credentials are never stored on BagaBay servers.',
      'We never sell, rent, or trade your personal contact information to third parties.',
    ],
    sections: [
      {
        heading: '01. Information We Collect',
        paragraphs: [
          'When you browse BagaBay (bagabay.com), place or look up an order, or contact our support team, we collect information needed to operate the store, fulfill your order, and help with your request.',
        ],
        bullets: [
          'Contact & Delivery Details: Full name, email address, 10-digit Indian mobile number, complete shipping address, city, state, and 6-digit PIN code.',
          'Order Information: Selected stretched canvas artworks, sizes (8×12", 16×20", or 20×30"), quantities, order number, and online payment method and payment status.',
          'Support Messages: The contact and order details you provide when you email us, along with any information or photos you share about your request.',
          'Browser Storage: Wishlist selections and your optional analytics preference are saved on your device. If you opt in, analytics and advertising tags may collect device, browsing and purchase-event information.',
        ],
      },
      {
        heading: '02. How We Use Your Information',
        paragraphs: [
          'Your personal data is processed strictly for legitimate e-commerce operations and customer communication:',
        ],
        bullets: [
          'Printing, hand-stretching, packing, and dispatching your custom canvas orders across India.',
          'Communicating with you about your order, delivery, or payment method when needed.',
          'Verifying your order when you check its status or request help with a damaged delivery, defect, or refund.',
          'Preventing fraudulent orders, unauthorized account access, and payment abuse.',
          'With your optional consent, measuring website usage and advertising performance. You can decline or change your choice using the Privacy choices control.'
        ],
      },
      {
        heading: '03. Payment Security',
        paragraphs: [
          'BagaBay records the payment method selected for your order. If you pay through a third-party payment service, that provider handles the payment details. BagaBay does not collect or store full card numbers, CVVs, banking passwords, or UPI PINs.',
        ],
      },
      {
        heading: '04. Sharing with Trusted Fulfillment Partners',
        paragraphs: [
          'We do not sell personal information. We share information needed to provide our services or meet our legal obligations.',
        ],
        bullets: [
          'Studio & Print Fulfillment Partners: To produce, quality-check, and pack your gallery-wrapped stretched canvases.',
          'Courier & Logistics Carriers: To deliver parcels and provide tracking where available.',
          'Website & Payment Service Providers: To deliver site resources or process payments where applicable.',
          'Email delivery providers: To send transactional order confirmations. Optional analytics providers (Google and Meta): To measure usage and advertising conversions only when you opt in.',
          'Legal & Regulatory Authorities: Only when required by applicable Indian law, court order, or valid governmental request.',
        ],
      },
      {
        heading: '05. Cookies & Local Storage',
        paragraphs: [
          'BagaBay uses browser storage to remember your wishlist on this device. You can clear that storage in your browser settings. The site also loads fonts from an external provider, which may receive technical information such as your IP address when your browser requests those resources.',
        ],
      },
      {
        heading: '06. Data Retention & Your Rights (DPDP Act, 2023)',
        paragraphs: [
          'We keep order and invoicing records for as long as needed to fulfill orders, resolve disputes, and meet applicable tax, accounting, and consumer protection obligations. You may ask us to access, correct, or delete your personal information, or to withdraw consent where processing relies on your consent. We handle requests under applicable law, including the Digital Personal Data Protection Act, 2023 (DPDP Act), as its provisions come into effect.',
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
      'All prices are listed in Indian Rupees (INR) inclusive of applicable taxes and standard delivery.',
      'The MRP is shown crossed out beside the price you pay. The discount is already taken off, with no code needed.',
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
        heading: '03. Pricing, Discounts & Payments',
        paragraphs: [
          'All listed prices are in Indian Rupees (₹ / INR) and include applicable GST and standard delivery unless otherwise stated. BagaBay reserves the right to adjust pricing or promotional offers prior to order confirmation.',
        ],
        bullets: [
          'Discounts: Where an artwork is sold below its MRP, the MRP is shown crossed out and the price beside it is the price you pay. When we run an offer code, it is entered or chosen at checkout, one code per order.',
          'Shipping Charges: Standard delivery across serviceable locations in India is included in the listed product price. No separate shipping charge is added at checkout.',
          'Payment Modes: We accept online payments through Razorpay, including the methods available in checkout. Cash on Delivery is not available.',
        ],
      },
      {
        heading: '04. Order Confirmation & Right to Cancel',
        paragraphs: [
          'Receipt of an order confirmation signifies that your order request has been logged. We reserve the right to decline or cancel an order in cases of non-serviceable PIN codes, suspected fraudulent activity or inadvertent pricing errors — in which case any prepaid amount is refunded in full within 5–7 business days.',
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
    effectiveDate: POLICY_EFFECTIVE_DATE,
    summaryPoints: [
      'Standard delivery across serviceable locations in India is included in every listed product price, with no extra shipping charge at checkout.',
      'Estimated dispatch within 2 business days of order confirmation.',
      'After dispatch, allow 3–5 business days for major metros, 5–7 for other cities, or 7–10 for remote locations.',
    ],
    sections: [
      {
        heading: '01. Studio Processing & Dispatch Time',
        paragraphs: [
          'We print, stretch, and inspect each canvas to order. We aim to dispatch within 2 business days (48 business hours) of order confirmation, excluding Sundays and national public holidays. Transit estimates start after dispatch.',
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
          'Standard delivery is included in every listed product price, with zero hidden handling fees:',
        ],
        bullets: [
          'No separate standard delivery fee is added at checkout for serviceable orders across India.',
          'The amount due is the price shown for your canvas, less any offer code applied at checkout.',
          'All orders are paid online; Cash on Delivery is unavailable.'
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
          'Use the "Track an Order" option with your BagaBay order number and the email address or mobile number you used at checkout. Contact BagaBay support if you need a courier tracking number or if your order is past its estimated delivery date.',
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
      'How to report a damaged or faulty canvas, request an eligible refund, or cancel an order before production.',
    lastUpdated: STORE_LEGAL_ENTITY.lastUpdated,
    effectiveDate: POLICY_EFFECTIVE_DATE,
    summaryPoints: [
      'For delivered orders, we offer a free replacement or a refund for damage or defects. Your legal rights also apply.',
      'Free cancellation within 6 hours of ordering before custom studio printing begins.',
      'Approved refunds settle in 5–7 business days to your original online payment method, subject to the payment provider’s processing time.',
    ],
    sections: [
      {
        heading: '01. Damaged or Faulty Artwork',
        paragraphs: [
          'If your canvas arrives damaged or faulty, contact us to request a free replacement or a full refund. Transit damage, a broken frame, and printing defects are examples of eligible issues.',
        ],
        bullets: [
          `Email ${STORE_LEGAL_ENTITY.supportEmail} within 7 calendar days of delivery so we can review the issue promptly. This reporting window does not limit rights under applicable law.`,
          'Include your order number, a short description, and clear photos of the canvas and packaging if available.',
          'If we need the affected item returned for an approved claim, we will provide return instructions and cover the return shipping.',
        ],
      },
      {
        heading: '02. Made-to-Order Return Policy',
        paragraphs: [
          'Each canvas is made to order. We do not accept post-delivery returns, exchanges, or refunds for change of mind, personal preference, or an artwork or size you selected by mistake.',
        ],
      },
      {
        heading: '03. Your Consumer Rights',
        paragraphs: [
          'Your rights under applicable consumer protection law still apply, including where you receive the wrong item, the item materially differs from what was advertised or agreed, or a delivery misses the stated schedule in circumstances where the law provides a remedy.',
        ],
      },
      {
        heading: '04. Order Cancellation Policy',
        paragraphs: [
          'You may request a full cancellation free of charge within 6 hours of placing your order, provided your artwork has not yet entered studio printing or been handed to the courier.',
          `To cancel, email ${STORE_LEGAL_ENTITY.supportEmail} with your Order Number and "Cancel Order" in the subject line. Orders that have already entered production or shipped cannot be cancelled.`,
        ],
      },
      {
        heading: '05. Refund Processing Timelines',
        paragraphs: [
          'We aim to process approved refunds within 5–7 business days. Your payment provider may need additional time to post the credit.',
        ],
        bullets: [
          'Prepaid Orders (UPI, Cards, NetBanking): Credited back to the original payment source within 5–7 business days (subject to your bank’s clearing cycle).',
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
    effectiveDate: POLICY_EFFECTIVE_DATE,
    summaryPoints: [
      'Around 90% of our designs are created in-house and available exclusively through BagaBay.',
      '380 GSM archival matte canvas hand-stretched over sleek 0.75" solid pinewood frames.',
      'Continuous side-wrapped edges delivered ready to hang across India.',
    ],
    sections: [
      {
        heading: '01. Why We Started BagaBay',
        paragraphs: [
          'Modern Indian homes deserve wall art that feels deeply rooted in culture, devotion, and Vastu symbolism — without looking dated or mass-produced. BagaBay was created to bridge timeless sacred iconography with clean contemporary gallery presentation.',
          'Our collection spans portraits of Mahadev, Shri Ganesha, Maa Lakshmi, and Shri Krishna, along with Vastu Seven Horses, Kashi Ghats, Madhubani-inspired designs, and meditative ink studies. Most designs come from our own studio.',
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
          'Whether you are elevating a new apartment, energizing an east-facing workspace with Vastu artwork, or gifting an auspicious housewarming canvas, BagaBay pairs straightforward online ordering (online payments, automatic bundle tiers up to 15% off) with 48-hour dispatch and pan-India delivery.',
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
      'Everything you need to know about our stretched canvas materials, sizing, prices, shipping, and replacements.',
    lastUpdated: STORE_LEGAL_ENTITY.lastUpdated,
    summaryPoints: [
      'Ready to hang right out of the box — no extra framing required.',
      'Available in 3 proportions: 8×12", 16×20", and 20×30".',
      'The discount off MRP is already in the price shown; standard delivery is included on every order.',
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
    question: 'How do discounts and delivery charges work?',
    answer:
      'The price on each artwork page is the price you pay. Where there is a discount, the MRP is shown crossed out beside it, and you need no code. Standard delivery across serviceable locations in India is included in each product price, with no extra shipping charge at checkout.',
  },
  {
    id: 'delivery-time',
    category: 'Shipping & Delivery',
    question: 'How fast will my order arrive across India?',
    answer:
      'We aim to dispatch within 2 business days of order confirmation. After dispatch, delivery typically takes 3–5 business days for major metros, 5–7 for other cities, and 7–10 for remote locations.',
  },
  {
    id: 'cod-prepaid',
    category: 'Orders & Refunds',
    question: 'Which online payment methods can I use?',
    answer:
      'You can pay online through Razorpay using the payment methods available in checkout, such as UPI, cards and netbanking. We do not offer Cash on Delivery.',
  },
  {
    id: 'damaged-parcel',
    category: 'Orders & Refunds',
    question: 'What if my canvas arrives damaged during shipping?',
    answer:
      `Email ${STORE_LEGAL_ENTITY.supportEmail} within 7 calendar days of delivery with your order number and photos if available. We offer a free replacement or refund for eligible damage or defects. Your legal rights also apply.`,
  },
  {
    id: 'cancel-order',
    category: 'Orders & Refunds',
    question: 'Can I cancel or modify my order after placing it?',
    answer:
      'Yes — orders can be cancelled or updated free of charge within 6 hours of purchase (before custom studio printing begins) by emailing hello@bagabay.com with your Order Number.',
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

