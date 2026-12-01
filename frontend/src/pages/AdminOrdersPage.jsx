import { useEffect, useState } from 'react'
import { apiRequest } from '../data/apiClient.js'
import { formatRupees } from '../data/storePricing.js'
import './AdminPages.css'

const statuses = ['Placed', 'Processing', 'Shipped', 'Delivered']

function AdminOrdersPage() {
  const [orders, setOrders] = useState([])
  const [filters, setFilters] = useState({ search: '', orderStatus: '', paymentStatus: '', from: '', to: '' })
  const [applied, setApplied] = useState(filters)
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)
  const [selectedOrder, setSelectedOrder] = useState(null)
  const [loadedQuery, setLoadedQuery] = useState('')
  const [error, setError] = useState('')
  const [busyOrder, setBusyOrder] = useState('')
  const params = new URLSearchParams({ page: String(page), pageSize: '25' })
  if (applied.search) params.set('search', applied.search)
  if (applied.orderStatus) params.set('orderStatus', applied.orderStatus)
  if (applied.paymentStatus) params.set('paymentStatus', applied.paymentStatus)
  if (applied.from && applied.to) {
    params.set('from', applied.from)
    params.set('to', applied.to)
  }
  const query = params.toString()
  const loading = loadedQuery !== query

  useEffect(() => {
    let active = true
    apiRequest(`/api/admin/orders?${query}`)
      .then((result) => {
        if (active) {
          setOrders(result.orders)
          setTotal(result.total)
        }
      })
      .catch((requestError) => { if (active) setError(requestError.message) })
      .finally(() => { if (active) setLoadedQuery(query) })
    return () => { active = false }
  }, [query])

  const applyFilters = (event) => {
    event.preventDefault()
    setPage(1)
    setSelectedOrder(null)
    setApplied(filters)
  }

  const showOrder = async (orderId) => {
    setError('')
    try {
      const { order } = await apiRequest(`/api/admin/orders/${encodeURIComponent(orderId)}`)
      setSelectedOrder(order)
    } catch (requestError) {
      setError(requestError.message)
    }
  }

  const updateOrder = async (order, update) => {
    setBusyOrder(order.id)
    setError('')
    try {
      const { order: updated } = await apiRequest(`/api/admin/orders/${encodeURIComponent(order.id)}`, {
        method: 'PATCH',
        body: JSON.stringify(update),
      })
      setOrders((current) => current.map((item) => item.id === order.id ? { ...item, ...updated } : item))
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusyOrder('')
    }
  }

  return (
    <section className="admin-content">
      <div className="admin-page-heading"><div><p className="admin-eyebrow">FULFILMENT</p><h1>Customer orders</h1><p>Orders stored in ShopSphere. Demo payments are simulated; COD payment status must be confirmed by an administrator.</p></div></div>
      <form className="admin-filter-bar" onSubmit={applyFilters}>
        <label>Search order or customer<input value={filters.search} maxLength="100" onChange={(event) => setFilters((current) => ({ ...current, search: event.target.value }))} placeholder="Order ID, name or email" /></label>
        <label>Order status<select value={filters.orderStatus} onChange={(event) => setFilters((current) => ({ ...current, orderStatus: event.target.value }))}><option value="">All statuses</option>{statuses.map((status) => <option value={status} key={status}>{status}</option>)}</select></label>
        <label>Payment status<select value={filters.paymentStatus} onChange={(event) => setFilters((current) => ({ ...current, paymentStatus: event.target.value }))}><option value="">All payments</option>{['created', 'pending', 'paid', 'failed', 'cancelled'].map((status) => <option value={status} key={status}>{status}</option>)}</select></label>
        <label>From<input type="date" value={filters.from} onChange={(event) => setFilters((current) => ({ ...current, from: event.target.value }))} /></label>
        <label>To<input type="date" value={filters.to} onChange={(event) => setFilters((current) => ({ ...current, to: event.target.value }))} /></label>
        <button type="submit"><i className="bi bi-search" /> Apply filters</button>
      </form>
      {Boolean(filters.from || filters.to) && (!filters.from || !filters.to) && <p className="admin-footnote">Both dates are required for date filtering.</p>}
      {error && <p className="admin-error" role="alert">{error}</p>}
      {loading && <p className="admin-loading" role="status">Loading orders…</p>}
      {!loading && !error && orders.length === 0 && <p className="admin-empty">No orders have been placed yet.</p>}
      {!loading && orders.length > 0 && <div className="admin-table-wrap">
        <table className="admin-table">
          <thead><tr><th>Order</th><th>Customer</th><th>Products</th><th>Total</th><th>Payment method</th><th>Payment status</th><th>Order status</th><th>Update</th><th>Details</th></tr></thead>
          <tbody>{orders.map((order) => (
            <tr key={order.id}>
              <td><strong>{order.id}</strong><br /><small>{new Date(order.createdAt).toLocaleString()}</small></td>
              <td>{order.customer?.name}<br /><small>{order.customer?.email}</small></td>
              <td>{order.items.map((item) => `${item.name} × ${item.quantity}`).join(', ')}</td>
              <td>{formatRupees(order.total)}</td>
              <td>{order.paymentMethod === 'cod' ? 'Cash on Delivery' : order.paymentMethod === 'demo_online' ? 'Online Payment (Demo)' : 'Legacy payment method'}</td>
              <td>{order.paymentStatus}{order.demoTransactionId && <><br /><small>{order.demoTransactionId}</small></>}</td>
              <td><select aria-label={`Order status for ${order.id}`} value={order.orderStatus} disabled={busyOrder === order.id} onChange={(event) => updateOrder(order, { orderStatus: event.target.value })}>{statuses.map((status) => <option value={status} key={status}>{status}</option>)}</select></td>
              <td>{order.paymentMethod === 'cod' && order.paymentStatus === 'pending'
                ? <button className="admin-button" type="button" disabled={busyOrder === order.id} onClick={() => updateOrder(order, { paymentStatus: 'paid' })}>{busyOrder === order.id ? 'Saving…' : 'Mark COD collected'}</button>
                : '—'}</td>
              <td><button className="admin-button" type="button" onClick={() => showOrder(order.id)}>View details</button></td>
            </tr>
          ))}</tbody>
        </table>
        <div className="admin-pagination"><span>{total.toLocaleString('en-IN')} order(s) · Page {page}</span><div><button type="button" disabled={page <= 1} onClick={() => setPage((current) => current - 1)}>Previous</button> <button type="button" disabled={page * 25 >= total} onClick={() => setPage((current) => current + 1)}>Next</button></div></div>
      </div>}
      {selectedOrder && <section className="admin-panel admin-panel-spaced">
        <div className="admin-activity-heading"><div><h2>Order {selectedOrder.id}</h2><p>{selectedOrder.customer?.name} · {selectedOrder.customer?.email}</p></div><button className="admin-button" type="button" onClick={() => setSelectedOrder(null)}>Close details</button></div>
        <p><strong>Phone:</strong> {selectedOrder.customer?.phone || '—'} · <strong>Delivery address:</strong> {selectedOrder.customer?.address || '—'}</p>
        <p><strong>Payment:</strong> {selectedOrder.paymentMethod} / {selectedOrder.paymentStatus} · <strong>Order status:</strong> {selectedOrder.orderStatus}</p>
        <p><strong>Subtotal:</strong> {formatRupees(selectedOrder.subtotal || 0)} · <strong>Discount:</strong> {formatRupees(selectedOrder.discount || 0)} · <strong>Delivery:</strong> {formatRupees(selectedOrder.deliveryCharges || 0)} · <strong>Total:</strong> {formatRupees(selectedOrder.total || 0)}</p>
        <ul>{selectedOrder.items?.map((item) => <li key={`${selectedOrder.id}-${item.productId}`}>{item.name} × {item.quantity} · {formatRupees(item.priceInRupees)} each</li>)}</ul>
      </section>}
    </section>
  )
}

export default AdminOrdersPage
