import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { apiRequest } from '../data/apiClient.js'
import './AdminPages.css'

const currency = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 })

function AdminCustomerDetailsPage() {
  const { customerId } = useParams()
  const [data, setData] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    apiRequest(`/api/admin/customers/${encodeURIComponent(customerId)}`)
      .then((result) => { if (active) setData(result) })
      .catch((requestError) => { if (active) setError(requestError.message) })
    return () => { active = false }
  }, [customerId])

  if (error) return <section className="admin-content"><p className="admin-error" role="alert">{error}</p><Link to="/admin/customers">Back to customers</Link></section>
  if (!data) return <section className="admin-content"><p className="admin-loading" role="status">Loading customer profile…</p></section>
  const customer = data.customer

  return (
    <section className="admin-content">
      <div className="admin-page-heading"><div><p className="admin-eyebrow">CUSTOMER PROFILE</p><h1>{customer.name}</h1><p>{customer.email} · {customer.id}</p></div><Link className="admin-button secondary" to="/admin/customers">Back to customers</Link></div>
      <div className="admin-detail-grid">
        <article className="admin-detail-card"><h2>Account summary</h2><p>Registered: {customer.registrationDate ? new Date(customer.registrationDate).toLocaleString() : '—'}</p><p>Last login: {customer.lastLoginAt ? new Date(customer.lastLoginAt).toLocaleString() : '—'}</p><p>Last active: {customer.lastActiveAt ? new Date(customer.lastActiveAt).toLocaleString() : '—'}</p><p>Account status: {customer.accountStatus}</p><p>Email: {customer.email}</p><p>Phone: {customer.phone || '—'}</p><p>Saved delivery address: {customer.address || '—'}</p><p>Product views: {customer.productViews}</p><p>Product likes: {customer.productLikes}</p><p>Wishlist additions: {customer.wishlistAdditions}</p><p>Cart additions: {customer.cartAdditions}</p><p>Verified purchases: {customer.totalPurchases}</p><p>Total collected spend: {currency.format(customer.totalSpend)}</p><p>Segments: {customer.segments.join(', ') || '—'}</p></article>
        <article className="admin-detail-card"><h2>Preferences</h2><p>Favourite categories: {customer.favouriteCategories.join(', ') || '—'}</p><p>Favourite brands: {customer.favouriteBrands.join(', ') || '—'}</p><p>Current wishlist (from consented events): {customer.wishlistProducts.map((product) => product.name).join(', ') || '—'}</p><p>Recently viewed: {customer.recentlyViewed.map((product) => product.name).join(', ') || '—'}</p></article>
      </div>
      <section className="admin-panel">
        <h2>Complete order history</h2>
        {data.orders.length === 0 ? <p className="admin-empty">No previous orders.</p> : <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Order</th><th>Created</th><th>Products</th><th>Payment</th><th>Order status</th><th>Subtotal</th><th>Discount</th><th>Delivery</th><th>Total</th><th>Snapshot</th></tr></thead><tbody>{data.orders.map((order) => <tr key={order.id}>
          <td><strong>{order.id}</strong></td>
          <td>{order.createdAt ? new Date(order.createdAt).toLocaleString() : '—'}</td>
          <td>{order.items.map((item) => `${item.name} × ${item.quantity}`).join(', ')}</td>
          <td>{order.paymentMethod} / {order.paymentStatus}</td>
          <td>{order.orderStatus}</td>
          <td>{currency.format(order.subtotal || 0)}</td>
          <td>{currency.format(order.discount || 0)}</td>
          <td>{currency.format(order.deliveryCharges || 0)}</td>
          <td>{currency.format(order.total || 0)}</td>
          <td><details><summary>View details</summary><p>{order.customer?.name} · {order.customer?.email}</p><p>{order.customer?.phone}</p><p>{order.customer?.address}</p><p>Updated: {order.updatedAt ? new Date(order.updatedAt).toLocaleString() : '—'}</p></details></td>
        </tr>)}</tbody></table></div>}
      </section>
      <section className="admin-panel admin-panel-spaced">
        <h2>Customer activity history</h2>
        <p className="admin-footnote">Only activity explicitly associated with this account is shown. Anonymous guest events are never retroactively linked.</p>
        {data.activity.length === 0 ? <p className="admin-empty">No account-linked activity has been retained.</p> : <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Time</th><th>Customer</th><th>Email</th><th>Event</th><th>Product / search</th><th>Category</th><th>Page</th></tr></thead><tbody>{data.activity.map((event) => <tr key={event._id}><td>{new Date(event.occurredAt).toLocaleString()}</td><td>{event.customerName || customer.name}</td><td>{event.customerEmail || customer.email}</td><td>{event.eventType.replaceAll('_', ' ')}</td><td>{event.productName || event.productId || event.searchQuery || '—'}</td><td>{event.category || '—'}</td><td>{event.page || '—'}</td></tr>)}</tbody></table></div>}
      </section>
    </section>
  )
}

export default AdminCustomerDetailsPage
