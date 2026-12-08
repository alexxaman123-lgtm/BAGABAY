import { Star } from 'lucide-react';
import { REVIEWS, USING_PLACEHOLDER_REVIEWS } from '../data/reviews';

export function ReviewsMarquee() {
  // Made-up placeholder reviews must never show on the live store. Flip the flag in src/data/reviews.ts once REVIEWS holds real ones.
  if (REVIEWS.length === 0 || USING_PLACEHOLDER_REVIEWS) return null;
  const card = (r: (typeof REVIEWS)[number], i: number, hidden: boolean) => (
    <figure className="review-card" key={`${hidden ? 'b' : 'a'}-${i}`} aria-hidden={hidden || undefined}>
      <div className="review-stars" role="img" aria-label={`${r.stars} out of 5 stars`}>
        {[1, 2, 3, 4, 5].map((n) => <Star key={n} size={14} fill={n <= r.stars ? 'currentColor' : 'none'} />)}
      </div>
      <blockquote>{r.text}</blockquote>
      <figcaption>{r.name}</figcaption>
    </figure>
  );
  return (
    <section className="reviews-section" aria-labelledby="reviews-heading">
      <h2 id="reviews-heading">Loved at home</h2>
      <div className="reviews-viewport">
        <div className="reviews-track">
          {REVIEWS.map((r, i) => card(r, i, false))}
          {REVIEWS.map((r, i) => card(r, i, true))}
        </div>
      </div>
    </section>
  );
}
