import { Link } from 'react-router-dom'
import './HeroSection.css'

function HeroSection() {
  return (
    <section className="store-hero" id="home">
      <div className="container hero-layout">
        <div className="hero-message">
          <div className="hero-kicker"><span /> THE EVERYDAY, UPGRADED</div>
          <h1>Discover Products.<br />Shop <span>Smarter.</span></h1>
          <p>
            Your favorite products, exclusive deals, and personalized recommendations — all in one place.
          </p>
          <div className="hero-buttons">
            <Link className="hero-primary-button" to="/products">
              Explore Products <i className="bi bi-arrow-up-right" aria-hidden="true" />
            </Link>
            <a className="hero-secondary-button" href="#flash-sale">
              <i className="bi bi-lightning-charge-fill" aria-hidden="true" /> Discover Deals
            </a>
          </div>
          <div className="hero-social-proof">
            <div className="hero-avatar-stack" aria-hidden="true">
              <span>J</span><span>M</span><span>A</span><span>K</span>
            </div>
            <div><strong>12k+</strong><span> happy shoppers and counting</span></div>
            <div className="hero-social-rating"><i className="bi bi-star-fill" aria-hidden="true" /> 4.9/5</div>
          </div>
        </div>

        <div className="hero-visual">
          <div className="hero-image-frame">
            <img
              src="https://images.unsplash.com/photo-1441986300917-64674bd600d8?auto=format&fit=crop&w=1400&q=90"
              alt="Beautifully curated modern lifestyle and fashion shop"
            />
            <div className="hero-image-wash" />
          </div>
          <div className="hero-float-card hero-float-deal">
            <span className="hero-float-icon"><i className="bi bi-lightning-charge-fill" aria-hidden="true" /></span>
            <span><strong>Today’s little extra</strong><small>Up to 40% off selected finds</small></span>
          </div>
          <div className="hero-float-card hero-float-product">
            <img
              src="https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=180&q=80"
              alt=""
            />
            <span><strong>Studio headphones</strong><small><b>₹7,499</b> <s>₹10,713</s></small></span>
            <span className="hero-product-star"><i className="bi bi-star-fill" aria-hidden="true" /> 4.9</span>
          </div>
          <div className="hero-orbit hero-orbit-one" />
          <div className="hero-orbit hero-orbit-two" />
        </div>
      </div>
    </section>
  )
}

export default HeroSection
