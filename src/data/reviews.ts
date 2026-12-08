export interface Review {
  name: string;
  stars: 4 | 5;
  text: string;
}

/**
 * PLACEHOLDER CONTENT. These are NOT real customer reviews.
 * The names and wording were drafted from Aman's voice note (Dec 8, 2026) as sample text only.
 * Replace this array with real customer reviews before presenting them as testimonials.
 * Set USING_PLACEHOLDER_REVIEWS to false once the entries below are real.
 */
export const USING_PLACEHOLDER_REVIEWS = true;

export const REVIEWS: Review[] = [
  { name: 'Rahul Agarwal', stars: 5, text: 'Ordered the Mahadev canvas for our living room. The colours are richer than the photos.' },
  { name: 'Ankita Agarwal', stars: 5, text: 'Came for the aesthetic art prints, stayed for the divine goddess art and the astrological pieces. Great work, Bhargavi.' },
  { name: 'Varun', stars: 4, text: 'Beautiful canvas and solid pinewood frame. Delivery took a day longer than expected.' },
  { name: 'Siddharth', stars: 5, text: 'Gifted the Krishna canvas to my parents. It now has the best wall in the house.' },
  { name: 'Shanaya', stars: 4, text: 'Love the zodiac painting. I picked the 16x20 and it looks great above my desk.' },
  { name: 'Tarun', stars: 5, text: 'Ready to hang and packed really well. The finish feels premium.' },
  { name: 'Lavanya', stars: 5, text: 'The Kashi ghats canvas brings so much calm to our room. Worth every rupee.' },
  { name: 'Kartikeya', stars: 4, text: 'Great detail up close. I wish there were more sizes, but I am happy with it.' },
  { name: 'Lavish', stars: 5, text: 'The seven horses canvas is a statement piece. Friends keep asking where it is from.' },
  { name: 'Ankita', stars: 4, text: 'Lovely devotional art without feeling heavy. Easy ordering and quick support.' },
];
