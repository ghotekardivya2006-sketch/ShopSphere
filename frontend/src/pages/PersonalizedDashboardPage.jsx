import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import ProductCard from '../components/ProductCard.jsx'
import { useStore } from '../context/useStore.js'
import { getCustomerSegment, getPersonalizedRecommendations } from '../data/customerIntelligence.js'
import { apiRequest } from '../data/apiClient.js'
import { isDemoMode } from '../data/demoMode.js'
import { formatRupees } from '../data/storePricing.js'
import './IntelligencePages.css'

function PersonalizedDashboardPage() {
  const { products, activity, wishlist, account, addToCart, toggleWishlist } = useStore()
  const [orders, setOrders] = useState([])
  const [ordersLoading, setOrdersLoading] = useState(!isDemoMode)
  const [orderNotice, setOrderNotice] = useState('')

  useEffect(() => {
    if (isDemoMode) return undefined
    let active = true
    apiRequest('/api/orders')
      .then((data) => {
        if (active) setOrders(data.orders || [])
      })
      .catch((error) => {
        if (active) {
          setOrderNotice(error.status === 401
            ? 'Your session could not be verified. Sign in again to view your saved orders.'
            : error.message)
        }
      })
      .finally(() => { if (active) setOrdersLoading(false) })
    return () => { active = false }
  }, [])

  const segment = getCustomerSegment({ orders, activity })
  const recommendations = getPersonalizedRecommendations({
    products,
    activity,
    wishlist,
    orders,
  })

  return (
    <section className="commerce-page-section intelligence-page">
      <div className="container">
        <div className="intelligence-hero">
          <div>
            <p className="commerce-eyebrow">YOUR SHOPSPHERE</p>
            <h1>A little more personal, {account?.name?.split(' ')[0] || 'just for you'}.</h1>
            <p>Recommendations are based on your saved activity and verified purchases.</p>
          </div>
          <div className="segment-card">
            <span className="segment-icon"><i className="bi bi-stars" aria-hidden="true" /></span>
            <div><small>YOUR SHOPPING STYLE</small><strong>{segment.name}</strong><span>{segment.offer}</span></div>
          </div>
        </div>

        <div className="insight-stat-grid">
          <article><span>Recently viewed</span><strong>{activity.recentlyViewed.length}</strong><small>Product pages explored</small></article>
          <article><span>Wishlist</span><strong>{wishlist.length}</strong><small>Saved for later</small></article>
          <article><span>Orders</span><strong>{orders.length}</strong><small>Orders saved to your ShopSphere account</small></article>
        </div>

        <div className="commerce-page-heading insight-section-heading">
          <div><p className="commerce-eyebrow">YOUR SHOPPING HISTORY</p><h2>Recent orders</h2><p>Orders saved to your customer account.</p></div>
          <Link className="commerce-text-link" to="/orders">View all orders <i className="bi bi-arrow-right" aria-hidden="true" /></Link>
        </div>
        {orderNotice && <p className="form-feedback is-error" role="alert">{orderNotice}</p>}
        {ordersLoading ? <p role="status">Loading your saved orders…</p> : orders.length ? (
          <div className="dashboard-order-list">
            {orders.slice(0, 3).map((order) => (
              <article className="dashboard-order-row" key={order._id}>
                <div>
                  <strong>Order {String(order._id).slice(-8).toUpperCase()}</strong>
                  <span>{new Date(order.createdAt).toLocaleDateString('en-IN')} · {order.items.length} item(s)</span>
                </div>
                <div>
                  <strong>{formatRupees(order.total)}</strong>
                  <span>{order.orderStatus} · Payment {order.paymentStatus}</span>
                </div>
                <Link to={`/orders/${order._id}`} aria-label={`View order ${String(order._id).slice(-8)}`}>
                  View order <i className="bi bi-arrow-right" aria-hidden="true" />
                </Link>
              </article>
            ))}
          </div>
        ) : !orderNotice ? (
          <div className="commerce-empty-state dashboard-orders-empty">
            <span><i className="bi bi-box-seam" aria-hidden="true" /></span>
            <h2>No orders yet</h2>
            <p>Orders placed while signed in will appear here after they are saved by ShopSphere.</p>
            <Link className="commerce-primary-button" to="/products">Explore products</Link>
          </div>
        ) : null}

        <div className="commerce-page-heading insight-section-heading">
          <div><p className="commerce-eyebrow">BASED ON YOUR ACTIVITY</p><h2>Recommended for you</h2><p>Each pick includes a reason so you can see what influenced it.</p></div>
          <Link className="commerce-text-link" to="/product-finder">Tune your preferences <i className="bi bi-arrow-right" aria-hidden="true" /></Link>
        </div>
        {recommendations.length ? (
          <div className="intelligence-product-grid">
            {recommendations.map(({ product, reason }) => (
              <article className="intelligence-product" key={product.id}>
                <p className="recommendation-reason"><i className="bi bi-lightbulb" aria-hidden="true" /> {reason}</p>
                <ProductCard
                  product={product}
                  isWishlisted={wishlist.includes(product.id)}
                  onToggleWishlist={toggleWishlist}
                  onAddToCart={addToCart}
                  showBrand
                  currency="INR"
                  price={product.priceInRupees}
                  originalPrice={product.originalPriceInRupees}
                  addButtonLabel="Add to cart"
                />
              </article>
            ))}
          </div>
        ) : <div className="commerce-empty-state"><h2>No recommendations yet</h2><p>Browse a few products or save a wishlist item to personalize your picks.</p><Link className="commerce-primary-button" to="/products">Explore products</Link></div>}

        <div className="intelligence-quick-links">
          <Link to="/market-intelligence"><i className="bi bi-graph-up-arrow" aria-hidden="true" /><span><strong>Market intelligence</strong><small>Compare with clearly marked sample benchmarks.</small></span><i className="bi bi-arrow-right" aria-hidden="true" /></Link>
          <Link to="/shop-by-your-look"><i className="bi bi-palette" aria-hidden="true" /><span><strong>Shop by your look</strong><small>Build style matches with your own manual selections.</small></span><i className="bi bi-arrow-right" aria-hidden="true" /></Link>
          <Link to="/rewards"><i className="bi bi-award" aria-hidden="true" /><span><strong>ShopSphere Rewards</strong><small>Points are earned only after payment verification.</small></span><i className="bi bi-arrow-right" aria-hidden="true" /></Link>
        </div>
      </div>
    </section>
  )
}

export default PersonalizedDashboardPage
