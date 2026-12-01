import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useStore } from '../context/useStore.js'
import { formatRupees } from '../data/storePricing.js'
import './IntelligencePages.css'

function PaymentResultPage() {
  const { orderId } = useParams()
  const { clearPurchasedCartItems } = useStore()
  const clearPurchasedCartRef = useRef(clearPurchasedCartItems)
  const clearedOrderId = useRef('')

  useEffect(() => {
    clearPurchasedCartRef.current = clearPurchasedCartItems
  }, [clearPurchasedCartItems])
  const [result, setResult] = useState({ loading: true, order: null, error: '' })

  useEffect(() => {
    let active = true
    fetch(`/api/orders/${encodeURIComponent(orderId)}`, { credentials: 'include' })
      .then(async (response) => {
        if (!response.ok) throw new Error(response.status === 401
          ? 'Sign in with the account used at checkout to view this payment.'
          : 'We could not confirm the payment status yet.')
        return response.json()
      })
      .then((data) => {
        if (active) {
          if (data.order.paymentStatus === 'paid' && clearedOrderId.current !== data.order._id) {
            clearedOrderId.current = data.order._id
            clearPurchasedCartRef.current(data.order.items)
          }
          if (['paid', 'failed', 'cancelled', 'pending'].includes(data.order.paymentStatus)) {
            sessionStorage.removeItem('shopsphere-checkout-session-v2')
          }
          setResult({ loading: false, order: data.order, error: '' })
        }
      })
      .catch((error) => {
        if (active) setResult({ loading: false, order: null, error: error.message })
      })
    return () => { active = false }
  }, [orderId])

  const paid = result.order?.paymentStatus === 'paid'
  const codPending = result.order?.paymentMethod === 'cod' && result.order?.paymentStatus === 'pending'
  const failed = result.order?.paymentStatus === 'failed' || result.order?.paymentStatus === 'cancelled'

  return (
    <section className="commerce-page-section intelligence-page payment-result-page">
      <div className={`payment-result-card ${paid ? 'is-paid' : failed ? 'is-failed' : ''}`}>
        <span className="payment-result-icon"><i className={`bi ${paid ? 'bi-check-circle' : failed ? 'bi-x-circle' : 'bi-hourglass-split'}`} aria-hidden="true" /></span>
        <p className="commerce-eyebrow">{codPending ? 'ORDER CONFIRMATION' : 'PAYMENT UPDATE'}</p>
        <h1>{result.loading ? 'Checking order status…' : paid ? 'Demo payment successful' : codPending ? 'Order placed — pay on delivery' : failed ? 'Demo payment not completed' : 'Payment status is pending'}</h1>
        {result.error && <p role="alert">{result.error}</p>}
        {!result.error && !result.loading && result.order && (
          <>
            <p>{paid
              ? 'This payment was simulated for demonstration. No real money was transferred. Your order and eligible rewards are recorded.'
              : codPending
                ? 'Your COD order is confirmed. Payment is pending and is due when the order is delivered.'
              : failed
                ? 'The demo payment was simulated as failed. No successful payment was recorded and no money was transferred. You can retry checkout.'
                : 'The order payment status is still being processed.'}</p>
            <div className="payment-result-summary">
              <span>Order reference</span><strong>{result.order.id || result.order._id}</strong>
              <span>Amount</span><strong>{formatRupees(result.order.total)}</strong>
              <span>Payment method</span><strong>{result.order.paymentMethod === 'cod' ? 'Cash on Delivery' : 'Online Payment (Demo)'}</strong>
              <span>Payment status</span><strong>{result.order.paymentStatus}</strong>
              {result.order.demoTransactionId && <><span>Demo transaction ID</span><strong>{result.order.demoTransactionId}</strong></>}
            </div>
          </>
        )}
        {result.loading && <p role="status">Loading the payment status saved on the ShopSphere server.</p>}
        <div className="payment-result-actions">
          {(paid || codPending) && <Link className="commerce-primary-button" to="/orders">View my orders</Link>}
          {!paid && !codPending && <Link className="commerce-primary-button" to="/checkout">Return to checkout</Link>}
          <Link className="commerce-text-link" to="/products">Continue shopping</Link>
        </div>
      </div>
    </section>
  )
}

export default PaymentResultPage
