import { Link } from 'react-router-dom'
import './PromoBanner.css'

function PromoBanner() {
  return (
    <section className="promo-banner-section">
      <div className="container">
        <div className="promo-banner">
          <span className="promo-banner-icon"><i className="bi bi-stars" aria-hidden="true" /></span>
          <div className="promo-banner-copy">
            <strong>Good finds, with current offers shown transparently.</strong>
            <span>Browse owner-managed promotions and eligible coupons available at checkout.</span>
          </div>
          <Link to="/products">Shop the edit <i className="bi bi-arrow-up-right" aria-hidden="true" /></Link>
          <span className="promo-banner-orbit" aria-hidden="true" />
        </div>
      </div>
    </section>
  )
}

export default PromoBanner
