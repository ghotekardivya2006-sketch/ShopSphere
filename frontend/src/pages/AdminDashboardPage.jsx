import { useEffect, useState } from 'react'
import { apiRequest } from '../data/apiClient.js'
import { rangeQuery } from '../data/adminApi.js'
import './AdminPages.css'

const currency = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 })

function BarChart({ title, data, labelKey }) {
  const maximum = Math.max(1, ...data.map((item) => item.revenue ?? item.value ?? item.count ?? 0))
  return (
    <section className="admin-panel">
      <h2>{title}</h2>
      {data.length === 0
        ? <p className="admin-empty">No recorded data for this period.</p>
        : <div className="admin-bar-chart" role="img" aria-label={`${title} bar chart`}>
          {data.map((item) => {
            const value = item.revenue ?? item.value ?? item.count ?? 0
            const formattedValue = item.revenue === undefined ? value.toLocaleString('en-IN') : currency.format(value)
            return (
              <div className="admin-bar-column" key={item[labelKey]}>
                <span title={`${item[labelKey]}: ${formattedValue}`} style={{ height: value > 0 ? `${Math.max(3, value / maximum * 100)}%` : '0%' }} />
                <small title={item[labelKey]}>{item[labelKey]}</small>
              </div>
            )
          })}
        </div>}
    </section>
  )
}

function RankList({ title, items, labelFor }) {
  return (
    <section className="admin-panel">
      <h2>{title}</h2>
      {items.length === 0
        ? <p className="admin-empty">No recorded data for this period.</p>
        : <ol className="admin-rank-list">{items.map((item) => (
          <li key={item.productId || item.brand || item.category}>
            <span>{labelFor(item)}</span><strong>{item.value.toLocaleString('en-IN')}</strong>
          </li>
        ))}</ol>}
    </section>
  )
}

function AdminDashboardPage() {
  const [range, setRange] = useState('30d')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [requestState, setRequestState] = useState({ key: '', overview: null, error: '' })
  const [activityState, setActivityState] = useState({ events: [], error: '', loading: true, updatedAt: null })
  const query = rangeQuery(range, from, to)

  useEffect(() => {
    let active = true
    apiRequest(`/api/admin/overview?${query}`)
      .then((data) => { if (active) setRequestState({ key: query, overview: data, error: '' }) })
      .catch((requestError) => { if (active) setRequestState({ key: query, overview: null, error: requestError.message }) })
    return () => { active = false }
  }, [query])

  useEffect(() => {
    let active = true
    let loadingRequest = false
    const refreshActivity = () => {
      if (loadingRequest) return
      loadingRequest = true
      apiRequest('/api/admin/activity?limit=30')
        .then((data) => {
          if (active) setActivityState({ events: data.activity, error: '', loading: false, updatedAt: new Date() })
        })
        .catch((requestError) => {
          if (active) setActivityState((current) => ({ ...current, error: requestError.message, loading: false }))
        })
        .finally(() => { loadingRequest = false })
    }
    refreshActivity()
    const timerId = window.setInterval(refreshActivity, 15000)
    return () => {
      active = false
      window.clearInterval(timerId)
    }
  }, [])

  const isCurrentResponse = requestState.key === query
  const overview = isCurrentResponse ? requestState.overview : null
  const error = isCurrentResponse ? requestState.error : ''
  const loading = !isCurrentResponse
  const cards = overview?.cards
  return (
    <section className="admin-content">
      <div className="admin-page-heading">
        <div><p className="admin-eyebrow">BUSINESS OVERVIEW</p><h1>Sales and customer analytics</h1><p>All values are calculated from persisted ShopSphere orders and consented activity events.</p></div>
      </div>
      <div className="admin-filter-bar">
        <label>Date range<select value={range} onChange={(event) => setRange(event.target.value)}><option value="today">Today</option><option value="7d">Last 7 days</option><option value="30d">Last 30 days</option><option value="90d">Last 90 days</option><option value="custom">Custom range</option></select></label>
        {range === 'custom' && <><label>From<input type="date" value={from} onChange={(event) => setFrom(event.target.value)} /></label><label>To<input type="date" value={to} onChange={(event) => setTo(event.target.value)} /></label></>}
      </div>
      {error && <p className="admin-error" role="alert">{error}</p>}
      {loading && <p className="admin-loading" role="status">Loading verified store data…</p>}
      {!loading && !error && overview && <>
        <div className="admin-kpi-grid">
          {[
            ['Collected revenue', currency.format(cards.revenue)],
            ['Total orders', cards.totalOrders.toLocaleString('en-IN')],
            ['Pending orders', cards.pendingOrders.toLocaleString('en-IN')],
            ['Products', cards.totalProducts.toLocaleString('en-IN')],
            ['Customers', cards.totalCustomers.toLocaleString('en-IN')],
            ['New customers', cards.newCustomers.toLocaleString('en-IN')],
            ['Returning customers', cards.returningCustomers.toLocaleString('en-IN')],
            ['Website visits', cards.websiteVisits.toLocaleString('en-IN')],
            ['Product views', cards.productViews.toLocaleString('en-IN')],
            ['Product likes', cards.productLikes.toLocaleString('en-IN')],
            ['Wishlist additions', cards.wishlistAdditions.toLocaleString('en-IN')],
            ['Cart additions', cards.cartAdditions.toLocaleString('en-IN')],
            ['Average order value', currency.format(cards.averageOrderValue)],
            ['Tracked conversion', `${cards.conversionRate}%`],
            ['Abandoned cart events', overview.abandonedCarts.toLocaleString('en-IN')],
          ].map(([label, value]) => <article className="admin-kpi-card" key={label}><span>{label}</span><strong>{value}</strong></article>)}
        </div>
        <div className="admin-chart-grid">
          <BarChart title="Daily consented website visits" data={overview.dailyVisits} labelKey="date" />
          <BarChart title="Monthly product views" data={overview.monthlyProductViews} labelKey="month" />
          <BarChart title="Daily collected revenue (INR)" data={overview.dailySales} labelKey="date" />
          <BarChart title="Monthly collected revenue (INR)" data={overview.monthlySales} labelKey="month" />
          <BarChart title="Customer engagement events" data={overview.customerEngagement} labelKey="activity" />
          <BarChart title="Revenue by category (INR)" data={overview.revenueByCategory} labelKey="category" />
          <RankList title="Best-selling products (units)" items={overview.bestSellingProducts} labelFor={(item) => item.name || item.productId} />
          <RankList title="Best-selling brands (units)" items={overview.bestSellingBrands} labelFor={(item) => item.brand} />
          <RankList title="Most viewed products" items={overview.mostViewedProducts} labelFor={(item) => item.name || item.productId} />
          <RankList title="Most liked products" items={overview.mostLikedProducts} labelFor={(item) => item.name || item.productId} />
          <RankList title="Most wishlisted products" items={overview.mostWishlistedProducts} labelFor={(item) => item.name || item.productId} />
          <RankList title="Most added to cart" items={overview.mostCartedProducts} labelFor={(item) => item.name || item.productId} />
          <RankList title="Products in abandoned carts" items={overview.mostAbandonedProducts} labelFor={(item) => item.name || item.productId} />
        </div>
        <section className="admin-panel admin-panel-spaced">
          <div className="admin-activity-heading"><div><h2>Live store activity</h2><p>Consent-based events refresh every 15 seconds.</p></div>{activityState.updatedAt && <small>Updated {activityState.updatedAt.toLocaleTimeString()}</small>}</div>
          {activityState.error && <p className="admin-error" role="alert">{activityState.error}</p>}
          {activityState.loading && activityState.events.length === 0
            ? <p className="admin-loading" role="status">Loading recent activity…</p>
            : activityState.events.length === 0
              ? <p className="admin-empty">No consented activity has been recorded in the retention period.</p>
            : <div className="admin-table-wrap"><table className="admin-table">
              <thead><tr><th>Time</th><th>Customer</th><th>Email</th><th>Activity</th><th>Product</th><th>Category</th></tr></thead>
              <tbody>{activityState.events.map((event) => (
                <tr key={event.id}>
                  <td>{new Date(event.occurredAt).toLocaleString()}</td>
                  <td>{event.customerName || event.visitor}</td>
                  <td>{event.customerEmail || '—'}</td>
                  <td>{event.eventType.replaceAll('_', ' ')}</td>
                  <td>{event.productName || event.productId || '—'}</td>
                  <td>{event.category || '—'}</td>
                </tr>
              ))}</tbody>
            </table></div>}
        </section>
        <h2 className="admin-section-title">ShopSphere Customer Insights</h2>
        <div className="admin-segment-grid">
          {overview.segments.map((segment) => <article className="admin-segment-card" key={segment.key}><span>{segment.label}</span><strong>{segment.count.toLocaleString('en-IN')}</strong><p><b>Rule:</b> {segment.criteria}</p><p><b>Strategy:</b> {segment.strategy}</p></article>)}
        </div>
        <p className="admin-footnote">Visits and engagement include only consented analytics events; anonymous activity is never linked to accounts. Collected revenue excludes simulated demo payments and includes COD orders only after an administrator records collection (plus historical non-demo paid orders). Customer segments are rule-based and may overlap.</p>
      </>}
    </section>
  )
}

export default AdminDashboardPage
