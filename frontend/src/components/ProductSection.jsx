import { Link } from 'react-router-dom'
import ProductCard from './ProductCard.jsx'
import './ProductSection.css'

function ProductSection({
  id,
  eyebrow,
  title,
  description,
  products,
  wishlist,
  onToggleWishlist,
  onAddToCart,
  variant = 'default',
}) {
  return (
    <section className={`product-section section-pad product-section--${variant}`} id={id}>
      <div className="container">
        <div className="section-title-row">
          <div>
            <p className="section-eyebrow">{eyebrow}</p>
            <h2 className="store-section-title">{title}</h2>
            <p className="product-section-description">{description}</p>
          </div>
          <Link className="section-more-link" to="/products">
            View all <i className="bi bi-arrow-right" aria-hidden="true" />
          </Link>
        </div>
        {products.length > 0 ? (
          <div className="product-grid">
            {products.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                isWishlisted={wishlist.includes(product.id)}
                onToggleWishlist={onToggleWishlist}
                onAddToCart={onAddToCart}
              />
            ))}
          </div>
        ) : (
          <div className="product-empty-state">
            <i className="bi bi-search" aria-hidden="true" />
            <p>No products found. Try a different search.</p>
          </div>
        )}
      </div>
    </section>
  )
}

export default ProductSection
