import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useStore } from '../context/useStore.js'
import { apiRequest } from '../data/apiClient.js'
import { isDemoMode } from '../data/demoMode.js'
import { calculateCartTotals, formatRupees } from '../data/storePricing.js'
import './CommercePages.css'

const checkoutSessionKey = 'shopsphere-checkout-session-v2'

function getCheckoutIdempotencyKey(cart, customer, paymentMethod, couponCode, points, forceNew = false) {
  const fingerprint = JSON.stringify({
    cart: cart.map(({ productId, quantity }) => `${productId}:${quantity}`).sort(),
    customer,
    paymentMethod,
    couponCode,
    points,
  })
  let cached
  try {
    cached = JSON.parse(sessionStorage.getItem(checkoutSessionKey) || 'null')
  } catch {
    cached = null
  }
  if (!forceNew && cached?.fingerprint === fingerprint && /^[\da-f-]{36}$/i.test(cached.key || '')) return cached.key

  const key = crypto.randomUUID()
  sessionStorage.setItem(checkoutSessionKey, JSON.stringify({ fingerprint, key }))
  return key
}

function CheckoutPage() {
  const navigate = useNavigate()
  const { products, cart, trackActivity, clearPurchasedCartItems, placeOrder } = useStore()
  const checkoutFingerprint = cart.map((item) => `${item.productId}:${item.quantity}`).sort().join('|')
  const items = cart
    .map((line) => {
      const product = products.find((item) => item.id === line.productId)
      return product ? { ...product, quantity: line.quantity } : null
    })
    .filter(Boolean)
  const totals = calculateCartTotals(items)
  const [couponInput, setCouponInput] = useState('')
  const [appliedCoupon, setAppliedCoupon] = useState(null)
  const [couponMessage, setCouponMessage] = useState('')
  const [availableCoupons, setAvailableCoupons] = useState([])
  const [rewards, setRewards] = useState(null)
  const [pointsToRedeem, setPointsToRedeem] = useState('0')
  const [paymentMethod, setPaymentMethod] = useState('demo_online')
  const [demoOutcome, setDemoOutcome] = useState('success')
  const [sessionError, setSessionError] = useState('')
  const [signedIn, setSignedIn] = useState(false)
  const [authLoading, setAuthLoading] = useState(true)
  const [checkoutError, setCheckoutError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [customer, setCustomer] = useState({
    name: '',
    email: '',
    phone: '',
    address: '',
  })

  useEffect(() => {
    if (checkoutFingerprint) trackActivity({ eventType: 'checkout_started', page: '/checkout' })
  }, [checkoutFingerprint, trackActivity])

  useEffect(() => {
    if (isDemoMode) return undefined
    let active = true
    apiRequest('/api/auth/me')
      .then(async (data) => {
        if (!active) return
        setSignedIn(true)
        setCustomer((current) => ({
          ...current,
          name: data.customer.name,
          email: data.customer.email,
          phone: current.phone || data.customer.phone || '',
          address: current.address || data.customer.address || '',
        }))
        try {
          const rewardsData = await apiRequest('/api/rewards/overview')
          if (active) {
            setRewards(rewardsData)
            setAvailableCoupons(rewardsData.coupons || [])
          }
        } catch (requestError) {
          if (active && requestError.status !== 401) setCheckoutError(requestError.message)
        }
      })
      .catch((requestError) => {
        if (!active) return
        if (requestError.status === 401) {
          setSessionError('ShopSphere could not verify your secure session. Sign in again. If this repeats, configure the frontend and API on same-site custom domains.')
          setCustomer((current) => ({ ...current, name: '', email: '' }))
        } else {
          setCheckoutError(requestError.message)
        }
      })
      .finally(() => {
        if (active) setAuthLoading(false)
      })
    return () => { active = false }
  }, [])

  const updateCustomer = (event) => {
    const { name, value } = event.target
    setCustomer((current) => ({ ...current, [name]: value }))
  }

  const applyCoupon = (event) => {
    event.preventDefault()
    const code = couponInput.trim().toUpperCase()
    const memberCoupon = availableCoupons.find((coupon) => coupon.code === code)
    const coupon = memberCoupon
      ? {
          valid: true,
          code,
          percentage: memberCoupon.discountPercent,
          amount: Math.round(totals.subtotal * memberCoupon.discountPercent / 100),
        }
      : { valid: false, code, amount: 0 }

    if (!coupon.valid) {
      setAppliedCoupon(null)
      setCouponMessage('That code is not available for this account. Check ShopSphere Rewards for member offers.')
      return
    }

    setAppliedCoupon(coupon)
    setCouponInput(coupon.code)
    setCouponMessage(`${coupon.code} applied — estimated savings ${formatRupees(coupon.amount)}. The server verifies all discounts at checkout.`)
  }

  const handlePlaceOrder = async (event) => {
    event.preventDefault()
    setCheckoutError('')
    if (isDemoMode) {
      const order = placeOrder({ customer, coupon: null })
      if (!order) {
        setCheckoutError('Your demo order could not be created. Check your cart and try again.')
        return
      }
      navigate(`/orders/${order.id}`)
      return
    }
    if (!signedIn) {
      setSessionError('ShopSphere could not verify your secure session. Sign in again. If this repeats, configure the frontend and API on same-site custom domains.')
      return
    }

    const points = paymentMethod === 'demo_online' ? Number(pointsToRedeem) : 0
    const availablePoints = Math.max(0, (rewards?.pointsBalance || 0) - (rewards?.reservedPoints || 0))
    if (!Number.isInteger(points) || points < 0 || points > availablePoints) {
      setCheckoutError('Enter a whole number of points within your available balance.')
      return
    }

    setSubmitting(true)
    try {
      const couponCode = appliedCoupon?.code || ''
      let idempotencyKey = getCheckoutIdempotencyKey(cart, customer, paymentMethod, couponCode, points)
      const createOrder = () => apiRequest('/api/payments/order', {
        method: 'POST',
        headers: { 'Idempotency-Key': idempotencyKey },
        body: JSON.stringify({
          items: cart.map(({ productId, quantity }) => ({ productId, quantity })),
          customer: { phone: customer.phone, address: customer.address },
          paymentMethod,
          couponCode,
          pointsRedeemed: points,
        }),
      })
      let result = await createOrder()
      if (['failed', 'cancelled'].includes(result.order.paymentStatus)) {
        idempotencyKey = getCheckoutIdempotencyKey(cart, customer, paymentMethod, couponCode, points, true)
        result = await createOrder()
      }

      const order = result.order
      if (order.paymentMethod === 'cod') {
        clearPurchasedCartItems(cart)
        navigate(`/payment/success/${order.id}`)
      } else {
        navigate(`/payment/demo/${order.id}`, { state: { outcome: demoOutcome } })
      }
    } catch (requestError) {
      if (requestError.status === 401) {
        setSignedIn(false)
        setSessionError('ShopSphere could not verify your secure session. Sign in again. If this repeats, configure the frontend and API on same-site custom domains.')
      } else {
        setCheckoutError(requestError.message)
      }
    } finally {
      setSubmitting(false)
    }
  }

  if (items.length === 0) {
    return (
      <section className="commerce-page-section">
        <div className="container">
          <div className="commerce-empty-state">
            <span><i className="bi bi-bag" aria-hidden="true" /></span>
            <p className="commerce-eyebrow">CHECKOUT</p>
            <h1>Your cart is empty.</h1>
            <p>Add a product before continuing to checkout.</p>
            <Link className="commerce-primary-button" to="/products">Browse products <i className="bi bi-arrow-right" aria-hidden="true" /></Link>
          </div>
        </div>
      </section>
    )
  }

  const appliedPercent = appliedCoupon?.percentage || 0
  const couponAmount = Math.round(totals.subtotal * appliedPercent / 100)
  const requestedPoints = paymentMethod === 'demo_online' ? Number(pointsToRedeem) || 0 : 0
  const finalTotal = Math.max(0, totals.subtotal - couponAmount - requestedPoints)

  return (
    <section className="commerce-page-section">
      <div className="container">
        <div className="commerce-page-heading">
          <div>
            <p className="commerce-eyebrow">{isDemoMode ? 'DEMO MODE · LOCAL ONLY' : 'SECURE CHECKOUT'}</p>
            <h1>Checkout</h1>
            <p>{isDemoMode ? 'Complete this sample order without signing in or making a payment.' : 'Choose a no-charge demo payment or pay on delivery.'}</p>
          </div>
          <Link className="commerce-text-link" to="/cart"><i className="bi bi-arrow-left" aria-hidden="true" /> Back to cart</Link>
        </div>

        <div className="checkout-layout">
          <form className="checkout-form-card" onSubmit={handlePlaceOrder}>
            <div className="checkout-form-section">
              <span className="checkout-step">01</span>
              <div><h2>Delivery details</h2><p>Where should we send your good finds?</p></div>
            </div>
            {!isDemoMode && !authLoading && !signedIn && (
              <p className="intelligence-sample-banner" role="alert">
                <i className="bi bi-person-lock" aria-hidden="true" />
                <span>{sessionError || 'Sign in before placing your order.'} <Link to="/login?next=/checkout">Sign in or create an account</Link></span>
              </p>
            )}
            {isDemoMode && <p className="intelligence-sample-banner"><i className="bi bi-info-circle" aria-hidden="true" /><span>Demo checkout only. Use sample contact details. This order will be saved in this browser’s localStorage, not to the ShopSphere backend or MongoDB. No payment is processed.</span></p>}
            <div className="checkout-fields">
              <label>Full name<input name="name" autoComplete="name" value={customer.name} readOnly={!isDemoMode} minLength="2" maxLength="100" onChange={updateCustomer} required /></label>
              <label>Email address<input name="email" type="email" autoComplete="email" value={customer.email} readOnly={!isDemoMode} maxLength="254" onChange={updateCustomer} required /></label>
              <label>Phone number<input name="phone" type="tel" autoComplete="tel" minLength="8" maxLength="18" value={customer.phone} onChange={updateCustomer} required /></label>
              <label className="checkout-address-field">Delivery address<textarea name="address" autoComplete="street-address" rows="3" minLength="8" maxLength="500" value={customer.address} onChange={updateCustomer} required /></label>
            </div>

            {!isDemoMode && <>
              <div className="checkout-form-section checkout-payment-section">
                <span className="checkout-step">02</span>
                <div><h2>Payment method</h2><p>Select how this demo order should be handled.</p></div>
              </div>
              <div className="checkout-method-options">
                <label className={`checkout-method-option ${paymentMethod === 'demo_online' ? 'is-selected' : ''}`}>
                  <input type="radio" name="paymentMethod" value="demo_online" checked={paymentMethod === 'demo_online'} onChange={() => setPaymentMethod('demo_online')} />
                  <span><strong>Online Payment (Demo)</strong><small>Choose a simulated successful or failed payment. No real money is transferred.</small></span>
                  <i className="bi bi-credit-card-2-front" aria-hidden="true" />
                </label>
                <label className={`checkout-method-option ${paymentMethod === 'cod' ? 'is-selected' : ''}`}>
                  <input type="radio" name="paymentMethod" value="cod" checked={paymentMethod === 'cod'} onChange={() => {
                    setPaymentMethod('cod')
                    setPointsToRedeem('0')
                  }} />
                  <span><strong>Cash on Delivery (COD)</strong><small>Place the order now and pay when it is delivered.</small></span>
                  <i className="bi bi-cash-coin" aria-hidden="true" />
                </label>
              </div>
              {paymentMethod === 'demo_online' && (
                <fieldset className="demo-outcome-options">
                  <legend>Simulate payment outcome</legend>
                  <label><input type="radio" name="demoOutcome" value="success" checked={demoOutcome === 'success'} onChange={() => setDemoOutcome('success')} /> Successful demo payment</label>
                  <label><input type="radio" name="demoOutcome" value="failure" checked={demoOutcome === 'failure'} onChange={() => setDemoOutcome('failure')} /> Failed demo payment</label>
                </fieldset>
              )}
            </>}
            {isDemoMode && <div className="checkout-form-section checkout-payment-section"><span className="checkout-step">02</span><div><h2>Payment</h2><p>No payment method is collected in Demo Mode.</p></div></div>}
            {checkoutError && <p className="form-feedback is-error" role="alert">{checkoutError}</p>}
            <button className="commerce-primary-button checkout-place-order" type="submit" disabled={(!isDemoMode && (authLoading || !signedIn)) || submitting}>
              {submitting ? 'Creating your order…' : isDemoMode ? `Place demo order · ${formatRupees(finalTotal)}` : `${paymentMethod === 'cod' ? 'Place COD order' : 'Continue to demo payment'} · ${formatRupees(finalTotal)}`}
              <i className="bi bi-arrow-right" aria-hidden="true" />
            </button>
            <p className="checkout-disclaimer"><i className="bi bi-info-circle" aria-hidden="true" /> {isDemoMode ? 'This is a local demonstration order. No data is sent to MongoDB, and no money moves.' : 'Demo payment is simulated only. No card details are collected and no money moves.'}</p>
          </form>

          <aside className="checkout-summary">
            <h2>Your order</h2>
            <div className="checkout-summary-items">
              {items.map((product) => (
                <div className="checkout-summary-item" key={product.id}>
                  <img src={product.image} alt="" />
                  <span><strong>{product.name}</strong><small>Qty {product.quantity} · {formatRupees(product.priceInRupees)} each</small></span>
                  <b>{formatRupees(product.priceInRupees * product.quantity)}</b>
                </div>
              ))}
            </div>
            {!isDemoMode && <form className="coupon-form" onSubmit={applyCoupon}>
              <label htmlFor="checkout-coupon">Coupon code</label>
              <div>
                <input id="checkout-coupon" placeholder="Enter coupon code" value={couponInput} onChange={(event) => {
                  setCouponInput(event.target.value)
                  setAppliedCoupon(null)
                  setCouponMessage('')
                }} />
                <button type="submit">Apply</button>
              </div>
              {couponMessage && <p className={`coupon-message ${appliedCoupon ? 'is-valid' : 'is-invalid'}`} role="status">{couponMessage}</p>}
              <small>Available offers are shown from active campaigns. Sign in to see eligible coupons.</small>
            </form>}
            {isDemoMode && <p className="intelligence-note">Coupons and rewards are unavailable in this local checkout.</p>}
            {!isDemoMode && paymentMethod === 'demo_online' && rewards?.pointsBalance > 0 && (
              <label className="points-redemption-field">Redeem points (1 point = ₹1)
                <input
                  type="number"
                  min="0"
                  max={Math.min(Math.max(0, rewards.pointsBalance - rewards.reservedPoints), Math.max(0, totals.subtotal - couponAmount - 1))}
                  step="1"
                  value={pointsToRedeem}
                  onChange={(event) => setPointsToRedeem(event.target.value)}
                />
                <small>{Math.max(0, rewards.pointsBalance - rewards.reservedPoints).toLocaleString('en-IN')} points available</small>
              </label>
            )}
            {paymentMethod === 'cod' && <p className="checkout-disclaimer">Rewards points are not redeemed on COD orders. Points are credited only after an order is marked paid.</p>}
            <div className="checkout-totals">
              <div className="summary-line"><span>Original price</span><span>{formatRupees(totals.originalSubtotal)}</span></div>
              <div className="summary-line"><span>Product discounts</span><span className="summary-savings">−{formatRupees(totals.productDiscount)}</span></div>
              <div className="summary-line"><span>Coupon {appliedCoupon ? `(${appliedCoupon.code})` : ''}</span><span className="summary-savings">{appliedCoupon ? `−${formatRupees(couponAmount)}` : '—'}</span></div>
              {requestedPoints > 0 && <div className="summary-line"><span>Points redeemed</span><span className="summary-savings">−{formatRupees(requestedPoints)}</span></div>}
              <div className="summary-line"><span>Delivery</span><span>Free</span></div>
              <div className="summary-divider" />
              <div className="summary-line summary-total"><strong>{isDemoMode ? 'Example total · no payment' : paymentMethod === 'cod' ? 'Payable on delivery' : 'Demo payable amount'}</strong><strong>{formatRupees(finalTotal)}</strong></div>
            </div>
          </aside>
        </div>
      </div>
    </section>
  )
}

export default CheckoutPage
