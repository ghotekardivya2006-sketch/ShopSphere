import { useState } from 'react'
import { Link } from 'react-router-dom'
import './Newsletter.css'

function Newsletter() {
  const [email, setEmail] = useState('')
  const [subscribed, setSubscribed] = useState(false)

  const handleSubmit = (event) => {
    event.preventDefault()
    if (!email.trim()) return
    setSubscribed(true)
  }

  return (
    <section className="newsletter-section" id="newsletter">
      <div className="container">
        <div className="newsletter-card">
          <div className="newsletter-decoration newsletter-decoration-one" aria-hidden="true" />
          <div className="newsletter-decoration newsletter-decoration-two" aria-hidden="true" />
          <div className="newsletter-copy">
            <span className="newsletter-kicker"><i className="bi bi-envelope-heart" aria-hidden="true" /> A NOTE FROM US</span>
            <h2>A little good<br />in your inbox.</h2>
            <p>First dibs on new finds, lovely offers, and the occasional happy surprise.</p>
          </div>
          <div className="newsletter-form-wrap">
            {subscribed ? (
              <div className="newsletter-success" role="status">
                <i className="bi bi-info-circle-fill" aria-hidden="true" />
                <span><strong>Email updates aren’t connected yet.</strong><small>Your address was not submitted or stored.</small></span>
              </div>
            ) : (
              <form className="newsletter-form" onSubmit={handleSubmit}>
                <label htmlFor="newsletter-email">Your email address</label>
                <div className="newsletter-input-row">
                  <input
                    id="newsletter-email"
                    type="email"
                    placeholder="you@example.com"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    required
                  />
                  <button type="submit">Count me in <i className="bi bi-arrow-right" aria-hidden="true" /></button>
                </div>
                <small>Email subscription delivery is not configured. See our <Link to="/privacy">privacy details</Link>.</small>
              </form>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}

export default Newsletter
