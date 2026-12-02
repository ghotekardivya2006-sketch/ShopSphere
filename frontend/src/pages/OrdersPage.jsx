import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useStore } from '../context/useStore.js'
import { formatRupees } from '../data/storePricing.js'
import { apiRequest } from '../data/apiClient.js'
import { downloadInvoice } from '../data/invoiceDownload.js'
import './CommercePages.css'

const orderSteps = ['Placed', 'Processing', 'Shipped', 'Delivered']

function OrderStatus({ status }) {
  const activeIndex = orderSteps.indexOf(status)

  return (
    <div className="order-progress" aria-label={`Order status: ${status}`}>
      {orderSteps.map((step, index) => (
        <div className={`order-progress-step ${index <= activeIndex ? 'is-complete' : ''} ${index === activeIndex ? 'is-current' : ''}`} key={step}>
          <span>{index < activeIndex ? <i className="bi bi-check" aria-hidden="true" /> : index + 1}</span>
          <small>{step}</small>
        </div>
      ))}
    </div>
  )
}

function OrderCard({ order }) {
  const methodLabel = order.isLocalDemo
    ? 'Demo order — saved in this browser only'
    : order.paymentMethod === 'cod'
    ? 'Cash on Delivery'
    : order.paymentMethod === 'demo_online'
      ? 'Online Payment (Demo)'
      : 'Legacy payment method'
  const paymentLabel = order.paymentStatus === 'paid' && order.paymentMethod === 'demo_online'
    ? 'Paid · simulated; no money transferred'
    : order.paymentStatus === 'paid'
      ? 'Paid'
      : order.paymentStatus === 'pending'
        ? 'Pending'
        : order.paymentStatus
  return (
    <article className="order-card">
      <header className="order-card-header">
        <div><span>ORDER ID</span><strong>{order.id}</strong></div>
        <div><span>ORDER DATE</span><strong>{new Date(order.createdAt).toLocaleDateString('en-IN', { dateStyle: 'medium' })}</strong></div>
        <div><span>ORDER TOTAL</span><strong>{formatRupees(order.total)}</strong></div>
        <span className="order-status-badge">{order.status}</span>
      </header>
      <div className="order-card-items">
        {order.items.map((item) => (
          <div className="order-card-item" key={item.id}>
            <img src={item.image} alt="" />
            <span><strong>{item.name}</strong><small>{item.brand} · Qty {item.quantity}</small></span>
            <span className="order-item-prices"><strong>{formatRupees(item.priceInRupees)} each</strong><small>Was {formatRupees(item.originalPriceInRupees)}</small></span>
          </div>
        ))}
      </div>
      <OrderStatus status={order.status} />
      <footer className="order-card-footer">
        <span><i className="bi bi-wallet2" aria-hidden="true" /> {methodLabel} · {paymentLabel}</span>
        <button className="order-details-button" type="button" onClick={() => downloadInvoice(order)}>Download invoice</button>
        <Link className="order-details-button" to={`/orders/${order.id}`}>View order details <i className="bi bi-arrow-right" aria-hidden="true" /></Link>
      </footer>
    </article>
  )
}

function OrderDetails({ order }) {
  return (
    <section className="commerce-page-section">
      <div className="container">
        <div className="commerce-page-heading">
          <div><p className="commerce-eyebrow">ORDER DETAILS</p><h1>{order.id}</h1><p>Placed {new Date(order.createdAt).toLocaleString('en-IN', { dateStyle: 'long', timeStyle: 'short' })}</p></div>
          <Link className="commerce-text-link" to="/orders"><i className="bi bi-arrow-left" aria-hidden="true" /> All orders</Link>
        </div>
        {order.isLocalDemo && <p className="intelligence-sample-banner">Demo order only: saved in this browser’s localStorage. It was not sent to ShopSphere or MongoDB, and no payment was processed.</p>}
        <div className="order-detail-layout">
          <article className="order-detail-items-card">
            <h2>Items in this order</h2>
            {order.items.map((item) => (
              <div className="order-detail-item" key={item.id}>
                <img src={item.image} alt="" />
                <span><strong>{item.name}</strong><small>{item.brand} · Quantity {item.quantity}</small></span>
                <span><strong>{formatRupees(item.priceInRupees * item.quantity)}</strong><small>Original {formatRupees(item.originalPriceInRupees * item.quantity)}</small></span>
              </div>
            ))}
            <div className="checkout-totals">
              <div className="summary-line"><span>Original price</span><span>{formatRupees(order.originalSubtotal)}</span></div>
              <div className="summary-line"><span>Product discounts</span><span className="summary-savings">−{formatRupees(order.productDiscount)}</span></div>
              {order.couponCode && <div className="summary-line"><span>Coupon ({order.couponCode})</span><span className="summary-savings">−{formatRupees(order.couponDiscount)}</span></div>}
              {order.pointsRedeemed > 0 && <div className="summary-line"><span>Rewards points</span><span className="summary-savings">−{formatRupees(order.pointsRedeemed)}</span></div>}
              <div className="summary-line"><span>Delivery</span><span>{formatRupees(order.deliveryCharges || 0)}</span></div>
              <div className="summary-divider" />
              <div className="summary-line summary-total"><strong>Order total</strong><strong>{formatRupees(order.total)}</strong></div>
            </div>
            <button className="commerce-primary-button" type="button" onClick={() => downloadInvoice(order)}>Download invoice</button>
          </article>
          <aside className="order-customer-card">
            <h2>Delivery details</h2>
            <strong>{order.customer?.name || '—'}</strong>
            <span>{order.customer?.email || '—'}</span>
            <span>{order.customer?.phone || '—'}</span>
            <p>{order.customer?.address || '—'}</p>
            <div className="order-payment-note"><i className="bi bi-info-circle" aria-hidden="true" /> {order.isLocalDemo ? 'Demo only — no payment processed' : `${order.paymentMethod === 'cod' ? 'Cash on Delivery' : order.paymentMethod === 'demo_online' ? 'Online Payment (Demo)' : 'Legacy payment method'} · ${order.paymentStatus}`}</div>
            {order.demoTransactionId && <p>Demo transaction ID: {order.demoTransactionId}</p>}
          </aside>
        </div>
        <div className="order-detail-status"><h2>Order progress</h2><OrderStatus status={order.status} /></div>
      </div>
    </section>
  )
}

function OrdersPage() {
  const { orderId } = useParams()
  const { orders: localOrders, isDemoMode, products } = useStore()
  const [page, setPage] = useState(1)
  const [serverOrders, setServerOrders] = useState([])
  const [serverOrder, setServerOrder] = useState(null)
  const [totalOrders, setTotalOrders] = useState(0)
  const [loadState, setLoadState] = useState({ key: '', error: '' })
  const requestKey = orderId || `order-list-${page}`
  const loading = loadState.key !== requestKey
  const loadError = loadState.key === requestKey ? loadState.error : ''

  useEffect(() => {
    let active = true

    const loadOrders = async () => {
      if (isDemoMode) {
        const demoOrders = localOrders.filter((order) => order.isLocalDemo)
        if (orderId) setServerOrder(demoOrders.find((order) => order.id === orderId) || null)
        else setServerOrders(demoOrders)
        setTotalOrders(demoOrders.length)
        setLoadState({ key: requestKey, error: '' })
        return
      }

      let errorMessage = ''
      try {
        if (orderId) {
          const data = await apiRequest(`/api/orders/${encodeURIComponent(orderId)}`)
          if (active) setServerOrder(data.order)
        } else {
          const data = await apiRequest(`/api/orders?page=${page}&pageSize=25`)
          if (active) setServerOrders(data.orders || [])
          if (active) setTotalOrders(data.total || 0)
        }
      } catch (error) {
        if (error.status !== 401 && error.status !== 404) errorMessage = error.message
      } finally {
        if (active) setLoadState({ key: requestKey, error: errorMessage })
      }
    }

    loadOrders()
    return () => { active = false }
  }, [isDemoMode, localOrders, orderId, page, requestKey])

  const selectedOrder = isDemoMode && serverOrder?.isLocalDemo && serverOrder.id === orderId ? {
    ...serverOrder,
    status: serverOrder.status,
    items: serverOrder.items.map((item) => ({
      ...item,
      id: item.id || item.productId,
    })),
  } : serverOrder && String(serverOrder._id) === orderId ? {
    ...serverOrder,
    id: String(serverOrder._id),
    createdAt: serverOrder.createdAt,
    status: serverOrder.orderStatus,
    paymentStatus: serverOrder.paymentStatus,
    paymentMethod: serverOrder.paymentMethod,
    demoTransactionId: serverOrder.demoTransactionId,
    items: serverOrder.items.map((item) => ({
      ...item,
      id: item.productId,
    })),
  } : null

  if (orderId && selectedOrder) return <OrderDetails order={selectedOrder} />

  if (orderId && !selectedOrder) {
    if (loading) {
      return <section className="commerce-page-section"><div className="container"><p role="status">Checking your verified order…</p></div></section>
    }
    return (
      <section className="commerce-page-section">
        <div className="container">
          <div className="commerce-empty-state">
            <span><i className="bi bi-receipt" aria-hidden="true" /></span>
            <h1>We couldn’t find that order.</h1>
            {loadError && <p role="alert">{loadError}</p>}
            <p>{isDemoMode ? 'This order is not available in the local demo data for this browser.' : 'Sign in with the account that placed the order, or check the order reference.'}</p>
            <Link className="commerce-primary-button" to="/orders">View my orders</Link>
          </div>
        </div>
      </section>
    )
  }

  return (
    <section className="commerce-page-section">
      <div className="container">
        <div className="commerce-page-heading">
          <div><p className="commerce-eyebrow">{isDemoMode ? 'DEMO MODE · THIS BROWSER ONLY' : 'THE GOOD THINGS, ORDERED'}</p><h1>My orders</h1><p>{isDemoMode ? 'Local demo orders only. They are not stored in MongoDB and no payment is processed.' : 'Your demo and COD orders, payment state, fulfilment progress, and invoices.'}</p></div>
          <Link className="commerce-text-link" to="/products"><i className="bi bi-arrow-left" aria-hidden="true" /> Continue shopping</Link>
        </div>
        {loadError && <p className="form-feedback is-error" role="alert">{loadError}</p>}
        {loading && <p role="status">Loading verified orders…</p>}
        {serverOrders.length > 0 ? (
          <div className="orders-list">
            {serverOrders.map((order) => isDemoMode ? order : ({
              ...order,
              id: String(order._id),
              status: order.orderStatus,
              paymentStatus: order.paymentStatus,
              paymentMethod: order.paymentMethod,
              demoTransactionId: order.demoTransactionId,
              items: order.items.map((item) => ({ ...item, id: item.productId })),
            })).map((order) => <OrderCard key={order.id} order={order} />)}
            <div className="orders-pagination">
              <span>{totalOrders.toLocaleString('en-IN')} order(s) · Page {page}</span>
              <div>
                <button type="button" disabled={page <= 1 || loading} onClick={() => setPage((current) => current - 1)}>Previous</button>
                <button type="button" disabled={page * 25 >= totalOrders || loading} onClick={() => setPage((current) => current + 1)}>Next</button>
              </div>
            </div>
          </div>
        ) : isDemoMode && !loading ? (
          <>
            <div className="commerce-empty-state">
              <span><i className="bi bi-box-seam" aria-hidden="true" /></span>
              <h2>No demo orders in this browser yet.</h2>
              <p>Complete guest checkout to add a local demo order. Your order history stays in this browser and is not stored in MongoDB.</p>
              <Link className="commerce-primary-button" to="/products">Explore products <i className="bi bi-arrow-right" aria-hidden="true" /></Link>
            </div>
            {products[0] && (
              <article className="order-card">
                <header className="order-card-header">
                  <div><span>ILLUSTRATIVE EXAMPLE ONLY</span><strong>SS-DEMO-EXAMPLE</strong></div>
                  <div><span>ORDER DATE</span><strong>Example</strong></div>
                  <div><span>EXAMPLE TOTAL</span><strong>{formatRupees(products[0].priceInRupees)}</strong></div>
                  <span className="order-status-badge">Preview</span>
                </header>
                <div className="order-card-items">
                  <div className="order-card-item">
                    <img src={products[0].image} alt="" />
                    <span><strong>{products[0].name}</strong><small>{products[0].brand} · Example quantity 1</small></span>
                    <span className="order-item-prices"><strong>{formatRupees(products[0].priceInRupees)}</strong><small>Illustrative price</small></span>
                  </div>
                </div>
                <p className="intelligence-sample-banner">This preview is not an order, customer record, or transaction. It is not saved anywhere. Place a demo order to see your own browser-local order history.</p>
              </article>
            )}
          </>
        ) : !loading && (
          <div className="commerce-empty-state">
            <span><i className="bi bi-box-seam" aria-hidden="true" /></span>
            <h2>No orders just yet.</h2>
            <p>{isDemoMode ? 'Demo orders you place in this browser will appear here.' : 'Orders you place using demo payment or COD will appear here.'}</p>
            <Link className="commerce-primary-button" to="/products">Explore products <i className="bi bi-arrow-right" aria-hidden="true" /></Link>
          </div>
        )}
      </div>
    </section>
  )
}

export default OrdersPage
