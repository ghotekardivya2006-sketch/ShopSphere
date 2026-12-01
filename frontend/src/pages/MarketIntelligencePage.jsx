import { Link } from 'react-router-dom'
import ProductCard from '../components/ProductCard.jsx'
import { useStore } from '../context/useStore.js'
import { getCompetitorComparison } from '../data/customerIntelligence.js'
import { formatRupees } from '../data/storePricing.js'
import './IntelligencePages.css'

function MarketIntelligencePage() {
  const { products, wishlist, addToCart, toggleWishlist } = useStore()

  return (
    <section className="commerce-page-section intelligence-page">
      <div className="container">
        <div className="commerce-page-heading">
          <div><p className="commerce-eyebrow">A CLEARER WAY TO COMPARE</p><h1>Market intelligence</h1><p>See how product value compares with illustrative benchmark prices.</p></div>
          <Link className="commerce-text-link" to="/products">Shop all products <i className="bi bi-arrow-right" aria-hidden="true" /></Link>
        </div>
        <div className="intelligence-sample-banner"><i className="bi bi-info-circle" aria-hidden="true" /><span><strong>Demonstration data only.</strong> Sample Market prices are generated examples, not live competitor listings. We do not scrape competitor websites. Connect an authorized pricing source before relying on these comparisons.</span></div>
        <div className="market-product-grid">
          {products.filter((product) => product.inStock).map((product) => {
            const comparison = getCompetitorComparison(product)
            const alternatives = products.filter((item) => item.category === product.category
              && item.id !== product.id
              && item.inStock
              && item.rating >= product.rating - 0.3
              && item.priceInRupees < product.priceInRupees)
            const alternative = alternatives.sort((a, b) => a.priceInRupees - b.priceInRupees)[0]
            return (
              <article className="market-card" key={product.id}>
                <div className="market-card-heading"><span>VALUE SCORE</span><strong>{comparison.valueScore}<small>/100</small></strong></div>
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
                <div className="market-comparison">
                  <div><span>ShopSphere price</span><strong>{formatRupees(product.priceInRupees)}</strong></div>
                  {comparison.competitors.map((competitor) => <div key={competitor.seller}><span>{competitor.seller} · sample</span><strong>{formatRupees(competitor.price)}</strong></div>)}
                  <p className={comparison.difference >= 0 ? 'market-positive' : 'market-negative'}>
                    {comparison.difference >= 0
                      ? `ShopSphere is ${formatRupees(comparison.difference)} below the sample average.`
                      : `ShopSphere is ${formatRupees(Math.abs(comparison.difference))} above the sample average.`}
                  </p>
                  {alternative && <div className="market-alternative"><span>Similar-rated lower-priced alternative</span><Link to={`/products/${alternative.id}`}>{alternative.name} · {formatRupees(alternative.priceInRupees)}</Link></div>}
                </div>
              </article>
            )
          })}
        </div>
      </div>
    </section>
  )
}

export default MarketIntelligencePage
