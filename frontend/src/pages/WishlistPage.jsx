import { Link } from 'react-router-dom'
import ProductCard from '../components/ProductCard.jsx'
import { useStore } from '../context/useStore.js'
import './CommercePages.css'

function WishlistPage() {
  const { products: catalogue, wishlist, toggleWishlist, addToCart } = useStore()
  const products = catalogue.filter((product) => wishlist.includes(product.id))

  return (
    <section className="commerce-page-section">
      <div className="container">
        <div className="commerce-page-heading">
          <div>
            <p className="commerce-eyebrow">SAVED FOR A GOOD DAY</p>
            <h1>Your wishlist</h1>
            <p>{products.length} favorite{products.length === 1 ? '' : 's'} saved on this device.</p>
          </div>
          <Link className="commerce-text-link" to="/products"><i className="bi bi-arrow-left" aria-hidden="true" /> Browse products</Link>
        </div>

        {products.length > 0 ? (
          <div className="wishlist-product-grid">
            {products.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                isWishlisted
                onToggleWishlist={toggleWishlist}
                onAddToCart={addToCart}
                showBrand
                currency="INR"
                price={product.priceInRupees}
                originalPrice={product.originalPriceInRupees}
                addButtonLabel="Add to cart"
              />
            ))}
          </div>
        ) : (
          <div className="commerce-empty-state">
            <span><i className="bi bi-heart" aria-hidden="true" /></span>
            <h2>No saved favorites just yet.</h2>
            <p>Tap the heart on anything you love and it’ll be waiting right here.</p>
            <Link className="commerce-primary-button" to="/products">Find your favorites <i className="bi bi-arrow-right" aria-hidden="true" /></Link>
          </div>
        )}
      </div>
    </section>
  )
}

export default WishlistPage
