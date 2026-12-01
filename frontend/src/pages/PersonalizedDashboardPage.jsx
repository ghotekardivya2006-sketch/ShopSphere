import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import ProductCard from '../components/ProductCard.jsx'
import { useStore } from '../context/useStore.js'
import { getCustomerSegment, getPersonalizedRecommendations } from '../data/customerIntelligence.js'
import './IntelligencePages.css'

function PersonalizedDashboardPage() {
  const { products, activity, wishlist, account, addToCart, toggleWishlist } = useStore()
  const [paidOrders, setPaidOrders] = useState([])
  const [orderNotice, setOrderNotice] = useState('')

  useEffect(() => {
    let active = true
    fetch('/api/orders', { credentials: 'include' })
      .then(async (response) => {
        if (response.status === 401) return { orders: [] }
        if (!response.ok) throw new Error('Verified order history is temporarily unavailable.')
        return response.json()
      })
      .then((data) => {
        if (active) setPaidOrders(data.orders || [])
      })
      .catch((error) => {
        if (active) setOrderNotice(error.message)
      })
    return () => { active = false }
  }, [])

  const segment = getCustomerSegment({ orders: paidOrders, activity })
  const recommendations = getPersonalizedRecommendations({
    products,
    activity,
    wishlist,
    orders: paidOrders,
  })

  return (
    <section className="commerce-page-section intelligence-page">
      <div className="container">
        <div className="intelligence-hero">
          <div>
            <p className="commerce-eyebrow">YOUR SHOPSPHERE</p>
            <h1>A little more personal, {account?.name?.split(' ')[0] || 'just for you'}.</h1>
            <p>Recommendations are based on activity saved in this browser and verified purchases when you sign in.</p>
          </div>
          <div className="segment-card">
            <span className="segment-icon"><i className="bi bi-stars" aria-hidden="true" /></span>
            <div><small>YOUR SHOPPING STYLE</small><strong>{segment.name}</strong><span>{segment.offer}</span></div>
          </div>
        </div>

        <div className="insight-stat-grid">
          <article><span>Recently viewed</span><strong>{activity.recentlyViewed.length}</strong><small>Product pages explored</small></article>
          <article><span>Wishlist</span><strong>{wishlist.length}</strong><small>Saved for later</small></article>
          <article><span>Verified purchases</span><strong>{paidOrders.length}</strong><small>Payments confirmed by ShopSphere</small></article>
        </div>

        <div className="commerce-page-heading insight-section-heading">
          <div><p className="commerce-eyebrow">BASED ON YOUR ACTIVITY</p><h2>Recommended for you</h2><p>Each pick includes a reason so you can see what influenced it.</p></div>
          <Link className="commerce-text-link" to="/product-finder">Tune your preferences <i className="bi bi-arrow-right" aria-hidden="true" /></Link>
        </div>
        {orderNotice && <p className="intelligence-note" role="status">{orderNotice} Recommendations still use your local browsing and wishlist.</p>}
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
