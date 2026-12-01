import { useEffect, useState } from 'react'
import { apiRequest } from '../data/apiClient.js'
import { rangeQuery } from '../data/adminApi.js'
import './AdminPages.css'

const currency = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 })

function AdminProductPerformancePage() {
  const [range, setRange] = useState('30d')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [requestState, setRequestState] = useState({ key: '', products: [], error: '' })
  const query = rangeQuery(range, from, to)

  useEffect(() => {
    let active = true
    apiRequest(`/api/admin/products?${query}`)
      .then((data) => { if (active) setRequestState({ key: query, products: data.products, error: '' }) })
      .catch((requestError) => { if (active) setRequestState({ key: query, products: [], error: requestError.message }) })
    return () => { active = false }
  }, [query])

  const isCurrentResponse = requestState.key === query
  const products = isCurrentResponse ? requestState.products : []
  const rankedProducts = [...products].sort((first, second) => (
    second.views - first.views
    || second.purchases - first.purchases
    || second.cartAdditions - first.cartAdditions
  ))
  const error = isCurrentResponse ? requestState.error : ''
  const loading = !isCurrentResponse

  return (
    <section className="admin-content">
      <div className="admin-page-heading"><div><p className="admin-eyebrow">CATALOGUE HEALTH</p><h1>Product performance</h1><p>Recorded views, likes, wishlist/cart activity, collected purchases, and attributed revenue for the selected range.</p></div></div>
      <div className="admin-filter-bar">
        <label>Date range<select value={range} onChange={(event) => setRange(event.target.value)}><option value="today">Today</option><option value="7d">Last 7 days</option><option value="30d">Last 30 days</option><option value="90d">Last 90 days</option><option value="custom">Custom range</option></select></label>
        {range === 'custom' && <><label>From<input type="date" value={from} onChange={(event) => setFrom(event.target.value)} /></label><label>To<input type="date" value={to} onChange={(event) => setTo(event.target.value)} /></label></>}
      </div>
      {error && <p className="admin-error" role="alert">{error}</p>}
      {loading && <p className="admin-loading" role="status">Loading product events and paid sales…</p>}
      {!loading && !error && <div className="admin-table-wrap">
        <table className="admin-table"><thead><tr><th>Product</th><th>Views</th><th>Clicks</th><th>Likes</th><th>Wishlists</th><th>Cart adds</th><th>Collected units</th><th>Revenue</th><th>View → purchase</th><th>Cart abandonment</th><th>Current stock</th><th>Listed discount</th><th>Action insight</th></tr></thead>
          <tbody>{rankedProducts.map((product) => <tr key={product.productId}><td><strong>{product.name}</strong><br /><small>{product.brand} · {product.category}</small></td><td>{product.views}</td><td>{product.clicks}</td><td>{product.likes}</td><td>{product.wishlistAdditions}</td><td>{product.cartAdditions}</td><td>{product.purchases}</td><td>{currency.format(product.revenue)}</td><td>{product.conversionRate}%</td><td>{product.cartAbandonments}</td><td>{product.stock}</td><td>{product.discountPercent}%</td><td>{product.insight}</td></tr>)}</tbody>
        </table>
      </div>}
      {!loading && !error && products.length === 0 && <p className="admin-empty">No catalogue products are configured.</p>}
      <p className="admin-footnote">Performance uses consented activity events and collected or historical paid orders. Simulated demo payments are excluded from collected units and revenue. Insight labels are rule-based prompts, not automated business decisions.</p>
    </section>
  )
}

export default AdminProductPerformancePage
