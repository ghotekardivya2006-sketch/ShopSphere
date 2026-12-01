import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import './FlashSale.css'

function FlashSale({ offer }) {
  const [now, setNow] = useState(null)
  const endTime = new Date(offer?.endsAt || '').getTime()
  const secondsLeft = now === null ? null : Number.isFinite(endTime) ? Math.max(0, Math.floor((endTime - now) / 1000)) : 0
  const hours = secondsLeft === null ? '--' : String(Math.floor(secondsLeft / 3600)).padStart(2, '0')
  const minutes = secondsLeft === null ? '--' : String(Math.floor((secondsLeft % 3600) / 60)).padStart(2, '0')
  const seconds = secondsLeft === null ? '--' : String(secondsLeft % 60).padStart(2, '0')

  useEffect(() => {
    if (!offer?.endsAt) return undefined
    const initialTimerId = window.setTimeout(() => setNow(Date.now()), 0)
    const timerId = window.setInterval(() => setNow(Date.now()), 1000)
    return () => {
      window.clearTimeout(initialTimerId)
      window.clearInterval(timerId)
    }
  }, [offer?.endsAt])

  if (!offer) return null

  return (
    <section className="flash-sale-section" id="flash-sale">
      <div className="container flash-sale-container">
        <div className="flash-sale-heading">
          <div>
            <span className="flash-sale-kicker"><i className="bi bi-lightning-charge-fill" aria-hidden="true" /> OWNER-MANAGED OFFER</span>
            <h2>{offer.name}</h2>
            <p>{offer.message}</p>
            {offer.couponCode && <p className="flash-sale-coupon">Use <strong>{offer.couponCode}</strong> at checkout for {offer.discountPercent}% off.</p>}
            <Link className="btn btn-light rounded-pill px-4 mt-2" to="/products">Shop the catalogue</Link>
          </div>
          <div className="flash-countdown-wrap" aria-label={secondsLeft === null ? 'Calculating offer countdown' : secondsLeft ? `Offer ends in ${hours} hours, ${minutes} minutes, ${seconds} seconds` : 'Offer has ended'}>
            <span className="flash-countdown-label">{secondsLeft === null ? 'ENDS IN' : secondsLeft ? 'OFFER ENDS IN' : 'OFFER ENDED'}</span>
            <div className="flash-countdown">
              <span><strong>{hours}</strong><small>HRS</small></span>
              <b>:</b>
              <span><strong>{minutes}</strong><small>MIN</small></span>
              <b>:</b>
              <span><strong>{seconds}</strong><small>SEC</small></span>
            </div>
          </div>
        </div>
      </div>
      <div className="flash-sale-decoration" aria-hidden="true" />
    </section>
  )
}

export default FlashSale
