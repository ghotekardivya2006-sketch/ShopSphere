import { Link } from 'react-router-dom'
import { useStore } from '../context/useStore.js'
import './ProductCard.css'

function ProductCard({
  product,
  isWishlisted,
  onToggleWishlist,
  onAddToCart,
  showBrand = false,
  currency = 'INR',
  price = product.priceInRupees,
  originalPrice = product.originalPriceInRupees,
  addButtonLabel = 'Quick add',
  isCompared = false,
  onToggleCompare,
}) {
  const { recordProductClick } = useStore()
  const currencyFormatter = new Intl.NumberFormat(currency === 'INR' ? 'en-IN' : 'en-US', {
    style: 'currency',
    currency,
    maximumFractionDigits: currency === 'INR' ? 0 : 2,
  })
  const discountPercent = originalPrice > 0
    ? Math.round((originalPrice - price) / originalPrice * 100)
    : 0
  const productLabel = discountPercent >= 40
    ? 'Best Offer'
    : discountPercent >= 30
      ? 'Special Deal'
      : product.label

  return (
    <article className="product-card">
      <div className="product-image-wrap">
        <Link to={`/products/${product.id}`} className="product-image-link" aria-label={`View ${product.name}`} onClick={() => recordProductClick(product.id)}>
          <img src={product.image} alt={product.name} loading="lazy" />
        </Link>
        {productLabel && <span className={`product-badge ${discountPercent >= 40 ? 'product-badge--best-offer' : ''}`}>{productLabel}</span>}
        {discountPercent > 0 && <span className="product-discount">-{discountPercent}%</span>}
        <button
          className={`product-wishlist ${isWishlisted ? 'is-wishlisted' : ''}`}
          type="button"
          aria-label={`${isWishlisted ? 'Remove' : 'Add'} ${product.name} ${isWishlisted ? 'from' : 'to'} wishlist`}
          aria-pressed={isWishlisted}
          onClick={() => onToggleWishlist(product.id)}
        >
          <i className={`bi ${isWishlisted ? 'bi-heart-fill' : 'bi-heart'}`} aria-hidden="true" />
        </button>
        {!product.inStock && <span className="product-out-of-stock">Out of stock</span>}
        <div className="product-card-actions">
          <button
            className="product-quick-add"
            type="button"
            disabled={!product.inStock}
            onClick={() => onAddToCart(product)}
          >
            <i className="bi bi-plus-lg" aria-hidden="true" /> {addButtonLabel}
          </button>
          {onToggleCompare && (
            <button
              className={`product-compare-button ${isCompared ? 'is-compared' : ''}`}
              type="button"
              aria-pressed={isCompared}
              onClick={() => onToggleCompare(product.id)}
            >
              <i className="bi bi-arrow-left-right" aria-hidden="true" />
              <span>{isCompared ? 'Added' : 'Compare'}</span>
            </button>
          )}
        </div>
      </div>
      <div className="product-info">
        <div className="product-category">{product.category}</div>
        {showBrand && <div className="product-brand">{product.brand}</div>}
        <Link className="product-name" to={`/products/${product.id}`} onClick={() => recordProductClick(product.id)}>{product.name}</Link>
        <div className="product-rating">
          {product.reviews > 0 ? <>
            <span className="product-stars" aria-label={`${product.rating} out of 5 stars`}>
              <i className="bi bi-star-fill" aria-hidden="true" />
            </span>
            <strong>{product.rating}</strong>
            <span>({product.reviews})</span>
          </> : <span>No reviews yet</span>}
        </div>
        <div className="product-price-row">
          <span className="product-price">{currencyFormatter.format(price)}</span>
          {originalPrice > price && <del>{currencyFormatter.format(originalPrice)}</del>}
        </div>
      </div>
    </article>
  )
}

export default ProductCard
