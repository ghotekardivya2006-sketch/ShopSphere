import './Reviews.css'

const reviews = [
  {
    quote: 'It feels like shopping with a friend who just happens to have really good taste. I found my new favorite lamp here.',
    name: 'Maya R.',
    detail: 'Verified shopper · Austin, TX',
    initials: 'MR',
    color: 'lavender',
  },
  {
    quote: 'Everything arrived beautifully packed and even better than the photos. The little details really make it special.',
    name: 'Jordan P.',
    detail: 'Verified shopper · Portland, OR',
    initials: 'JP',
    color: 'peach',
  },
  {
    quote: 'Finally a place where I can find thoughtful gifts and everyday things without spending hours searching.',
    name: 'Amara W.',
    detail: 'Verified shopper · Brooklyn, NY',
    initials: 'AW',
    color: 'sage',
  },
]

function Reviews() {
  return (
    <section className="reviews-section section-pad">
      <div className="container">
        <div className="reviews-header">
          <div>
            <p className="section-eyebrow">A few kind words</p>
            <h2 className="store-section-title">Don’t just take our word for it.</h2>
          </div>
          <div className="reviews-overall">
            <span><i className="bi bi-star-fill" aria-hidden="true" /> 4.9</span>
            <small>from 2,400+ happy customers</small>
          </div>
        </div>
        <div className="reviews-grid">
          {reviews.map((review) => (
            <article className="review-card" key={review.name}>
              <div className="review-stars" aria-label="5 out of 5 stars">
                {Array.from({ length: 5 }, (_, index) => (
                  <i className="bi bi-star-fill" key={index} aria-hidden="true" />
                ))}
              </div>
              <span className="review-quote-mark" aria-hidden="true">“</span>
              <blockquote>{review.quote}</blockquote>
              <div className="review-author">
                <span className={`review-avatar review-avatar--${review.color}`}>{review.initials}</span>
                <span><strong>{review.name}</strong><small>{review.detail}</small></span>
                <i className="bi bi-patch-check-fill review-verified" aria-label="Verified purchase" />
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  )
}

export default Reviews
