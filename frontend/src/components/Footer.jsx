import { Link } from 'react-router-dom'
import './Footer.css'

const footerLinks = [
  { title: 'Explore', links: [['Shop all', '/products'], ['New arrivals', '/products'], ['Best sellers', '/#best-sellers'], ['Deals & offers', '/#flash-sale']] },
  { title: 'Help & info', links: [['My orders', '/orders'], ['Contact us', 'mailto:hello@shopsphere.example'], ['Privacy & activity settings', '/privacy']] },
  { title: 'The details', links: [['Our story', '/#about'], ['Owner admin sign-in', '/admin/login']] },
]

function Footer() {
  return (
    <footer className="store-footer" id="footer">
      <div className="container">
        <div className="footer-main">
          <div className="footer-brand-column">
            <Link className="store-logo footer-logo" to="/">
              <span className="store-logo-mark"><i className="bi bi-bag-heart-fill" aria-hidden="true" /></span>
              <span>shop<span className="store-logo-accent">sphere</span><small>GOOD FINDS. GOOD FEELING.</small></span>
            </Link>
            <p>A little more joy in the everyday. Thoughtful finds, fair prices, and a shopping experience that just feels good.</p>
            <div className="footer-socials" aria-label="Social media">
              <a href="https://instagram.com" aria-label="Instagram"><i className="bi bi-instagram" aria-hidden="true" /></a>
              <a href="https://pinterest.com" aria-label="Pinterest"><i className="bi bi-pinterest" aria-hidden="true" /></a>
              <a href="https://tiktok.com" aria-label="TikTok"><i className="bi bi-tiktok" aria-hidden="true" /></a>
              <a href="https://facebook.com" aria-label="Facebook"><i className="bi bi-facebook" aria-hidden="true" /></a>
            </div>
          </div>
          {footerLinks.map((group) => (
            <div className="footer-link-group" key={group.title}>
              <h3>{group.title}</h3>
              {group.links.map(([label, href]) => href.startsWith('mailto:')
                ? <a href={href} key={label}>{label}</a>
                : <Link to={href} key={label}>{label}</Link>)}
            </div>
          ))}
          <div className="footer-contact">
            <h3>Here for you</h3>
            <p>Monday–Friday<br />9am–5pm (PT)</p>
            <a href="mailto:hello@shopsphere.example">hello@shopsphere.example</a>
          </div>
        </div>
        <div className="footer-bottom">
          <span>© ShopSphere. Made for the everyday.</span>
          <span className="footer-payments" aria-label="Payment methods">
            <i className="bi bi-credit-card" aria-hidden="true" />
            <i className="bi bi-paypal" aria-hidden="true" />
            <i className="bi bi-apple" aria-hidden="true" />
            <i className="bi bi-wallet2" aria-hidden="true" />
          </span>
          <Link to="/#home">Back to top <i className="bi bi-arrow-up" aria-hidden="true" /></Link>
        </div>
      </div>
    </footer>
  )
}

export default Footer
