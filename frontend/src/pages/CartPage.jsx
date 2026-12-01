import { Link, useNavigate } from 'react-router-dom'
import { calculateCartTotals, formatRupees } from '../data/storePricing.js'
import { useStore } from '../context/useStore.js'
import './CommercePages.css'

function CartPage() {
  const navigate = useNavigate()
  const { products, cart, updateCartQuantity, removeFromCart } = useStore()
  const items = cart
    .map((line) => {
      const product = products.find((item) => item.id === line.productId)
      return product ? { ...product, quantity: line.quantity } : null
    })
    .filter(Boolean)
  const totals = calculateCartTotals(items)

  if (items.length === 0) {
    return (
      <section className="commerce-page-section">
        <div className="container">
          <div className="commerce-empty-state">
            <span><i className="bi bi-bag" aria-hidden="true" /></span>
            <p className="commerce-eyebrow">YOUR SHOPPING BAG</p>
            <h1>Your cart is waiting for something good.</h1>
            <p>Explore thoughtful finds and add a favorite to get started.</p>
            <Link className="commerce-primary-button" to="/products">Explore products <i className="bi bi-arrow-right" aria-hidden="true" /></Link>
          </div>
        </div>
      </section>
    )
  }

  return (
    <section className="commerce-page-section">
      <div className="container">
        <div className="commerce-page-heading">
          <div>
            <p className="commerce-eyebrow">YOUR SHOPPING BAG</p>
            <h1>Your cart</h1>
            <p>{items.reduce((count, item) => count + item.quantity, 0)} good find(s), ready when you are.</p>
          </div>
          <Link className="commerce-text-link" to="/products"><i className="bi bi-arrow-left" aria-hidden="true" /> Keep exploring</Link>
        </div>

        <div className="cart-layout">
          <div className="cart-items-list">
            {items.map((product) => (
              <article className="cart-item" key={product.id}>
                <Link className="cart-item-image" to={`/products/${product.id}`}>
                  <img src={product.image} alt={product.name} />
                </Link>
                <div className="cart-item-info">
                  <span>{product.category} · {product.brand}</span>
                  <Link to={`/products/${product.id}`}><h2>{product.name}</h2></Link>
                  <div className="cart-item-price">
                    <strong>{formatRupees(product.priceInRupees)}</strong>
                    {product.originalPriceInRupees > product.priceInRupees && <del>{formatRupees(product.originalPriceInRupees)}</del>}
                    {product.discount > 0 && <small>{product.discount}% off</small>}
                  </div>
                  <div className="cart-item-controls">
                    <div className="quantity-control" aria-label={`Quantity for ${product.name}`}>
                      <button
                        type="button"
                        aria-label={`Decrease ${product.name} quantity`}
                        disabled={product.quantity <= 1}
                        onClick={() => updateCartQuantity(product.id, product.quantity - 1)}
                      >
                        <i className="bi bi-dash" aria-hidden="true" />
                      </button>
                      <span aria-live="polite">{product.quantity}</span>
                      <button
                        type="button"
                        aria-label={`Increase ${product.name} quantity`}
                        disabled={product.quantity >= 10}
                        onClick={() => updateCartQuantity(product.id, product.quantity + 1)}
                      >
                        <i className="bi bi-plus" aria-hidden="true" />
                      </button>
                    </div>
                    <button className="cart-remove-button" type="button" onClick={() => removeFromCart(product.id)}>
                      <i className="bi bi-trash3" aria-hidden="true" /> Remove
                    </button>
                  </div>
                </div>
                <strong className="cart-item-subtotal">{formatRupees(product.priceInRupees * product.quantity)}</strong>
              </article>
            ))}
          </div>

          <aside className="cart-summary">
            <h2>Order summary</h2>
            <div className="summary-line"><span>Original price</span><span>{formatRupees(totals.originalSubtotal)}</span></div>
            <div className="summary-line"><span>Product discounts</span><span className="summary-savings">−{formatRupees(totals.productDiscount)}</span></div>
            <div className="summary-line"><span>Delivery</span><span>Free</span></div>
            <div className="summary-divider" />
            <div className="summary-line summary-total"><strong>Subtotal</strong><strong>{formatRupees(totals.subtotal)}</strong></div>
            <p className="summary-note"><i className="bi bi-shield-check" aria-hidden="true" /> Secure demo checkout. Coupon codes are applied on the next step.</p>
            <button className="commerce-primary-button summary-checkout-button" type="button" onClick={() => navigate('/checkout')}>
              Continue to checkout <i className="bi bi-arrow-right" aria-hidden="true" />
            </button>
            <Link className="cart-coupon-hint" to="/checkout">Have a coupon? Apply it at checkout.</Link>
          </aside>
        </div>
      </div>
    </section>
  )
}

export default CartPage
