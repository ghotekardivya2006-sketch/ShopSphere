import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { apiRequest } from '../data/apiClient.js'
import { isDemoMode } from '../data/demoMode.js'
import './IntelligencePages.css'

function RewardsPage() {
  const [rewards, setRewards] = useState(null)
  const [state, setState] = useState(() => isDemoMode
    ? { loading: false, error: '', signedIn: false }
    : { loading: true, error: '', signedIn: true })

  useEffect(() => {
    if (isDemoMode) return undefined
    let active = true
    apiRequest('/api/rewards/overview')
      .then((data) => {
        if (active) {
          setRewards(data)
          setState({ loading: false, error: '', signedIn: true })
        }
      })
      .catch((error) => {
        if (error.status === 401) {
          if (active) setState({ loading: false, error: '', signedIn: false })
          return
        }
        if (active) setState({ loading: false, error: error.message, signedIn: true })
      })
    return () => { active = false }
  }, [])

  return (
    <section className="commerce-page-section intelligence-page rewards-page">
      <div className="container">
        <div className="commerce-page-heading">
          <div><p className="commerce-eyebrow">GOOD SHOPPING COMES BACK AROUND</p><h1>ShopSphere Rewards</h1><p>Points are credited only after ShopSphere verifies a captured payment.</p></div>
        </div>
        {isDemoMode && <p className="intelligence-sample-banner">Demo Mode: rewards and account coupons require the live ShopSphere backend and are not simulated here.</p>}
        {state.loading && <p role="status">Loading your rewards…</p>}
        {state.error && <p className="form-feedback is-error" role="alert">{state.error}</p>}
        {!state.loading && !state.signedIn && (
          <div className="rewards-empty-state"><i className="bi bi-person-lock" aria-hidden="true" /><h2>Sign in to see your rewards</h2><p>Your balance and member offers are private to your account.</p><Link className="commerce-primary-button" to="/login?next=/rewards">Sign in</Link></div>
        )}
        {rewards && (
          <>
            <div className="rewards-overview-card">
              <div><span>AVAILABLE POINTS</span><strong>{rewards.pointsBalance.toLocaleString('en-IN')}</strong><small>100 points = ₹100 at checkout</small></div>
              <div className="membership-level"><i className="bi bi-award" aria-hidden="true" /><span>{rewards.membershipLevel} member</span><small>{rewards.lifetimePoints.toLocaleString('en-IN')} lifetime points earned</small></div>
            </div>
            <div className="membership-grid">
              {[
                ['Silver', '0 points', 'Earn 1 point per ₹100 paid.'],
                ['Gold', '500 lifetime points', 'Unlock member-only offers.'],
                ['Platinum', '1,500 lifetime points', 'Get priority offers and the best member deals.'],
              ].map(([level, threshold, benefit]) => (
                <article className={`membership-card ${rewards.membershipLevel === level ? 'is-current' : ''}`} key={level}>
                  <i className="bi bi-award" aria-hidden="true" /><strong>{level}</strong><span>{threshold}</span><p>{benefit}</p>
                  {rewards.membershipLevel === level && <small>YOUR CURRENT LEVEL</small>}
                </article>
              ))}
            </div>
            <section className="member-offers">
              <div className="commerce-page-heading"><div><p className="commerce-eyebrow">JUST FOR MEMBERS</p><h2>Your special offers</h2></div></div>
              {rewards.coupons?.length
                ? <div className="coupon-offer-grid">{rewards.coupons.map((coupon) => <article key={coupon.code}><span>{coupon.discountPercent}% OFF</span><strong>{coupon.code}</strong><p>{coupon.description}</p></article>)}</div>
                : <p className="intelligence-note">No member-only coupons are available yet. Check back after your next verified order.</p>}
            </section>
            <Link className="commerce-primary-button" to="/checkout?redeemPoints=1">Shop and redeem points <i className="bi bi-arrow-right" aria-hidden="true" /></Link>
          </>
        )}
      </div>
    </section>
  )
}

export default RewardsPage
