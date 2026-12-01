import { useMemo, useState } from 'react'
import ProductCard from '../components/ProductCard.jsx'
import { useStore } from '../context/useStore.js'
import { colourProfiles, findSmartProducts, rankFinderResults } from '../data/customerIntelligence.js'
import './IntelligencePages.css'

const initialCriteria = { budget: '', category: '', brand: '', rating: '0', colour: '', requirements: '' }

function SmartProductFinderPage() {
  const [criteria, setCriteria] = useState(initialCriteria)
  const [results, setResults] = useState(null)
  const [error, setError] = useState('')
  const { products, categories, brands, wishlist, addToCart, toggleWishlist, saveBudgetPreference, recordCategoryInterest } = useStore()
  const colours = useMemo(() => [...new Set(Object.values(colourProfiles).flat().filter((colour) => colour !== 'all' && colour !== 'neutral'))].sort(), [])

  const update = (event) => {
    const { name, value } = event.target
    setCriteria((current) => ({ ...current, [name]: value }))
  }

  const handleSubmit = (event) => {
    event.preventDefault()
    const budget = Number(criteria.budget)
    if (!Number.isFinite(budget) || budget <= 0) {
      setError('Enter a budget greater than zero.')
      setResults(null)
      return
    }

    setError('')
    saveBudgetPreference(budget)
    if (criteria.category) recordCategoryInterest(criteria.category)
    const matches = findSmartProducts(criteria, products)
    const alternatives = criteria.brand
      ? findSmartProducts({ ...criteria, brand: '' }, products).filter((product) => product.brand !== criteria.brand)
      : matches
    setResults(rankFinderResults(matches, alternatives))
  }

  return (
    <section className="commerce-page-section intelligence-page finder-page">
      <div className="container">
        <div className="commerce-page-heading">
          <div><p className="commerce-eyebrow">LESS SCROLLING, BETTER FINDS</p><h1>Smart product finder</h1><p>Set your budget and preferences. Every suggestion explains how it fits.</p></div>
        </div>
        <form className="finder-form" onSubmit={handleSubmit}>
          <label>Budget (₹)<input name="budget" type="number" min="1" step="1" value={criteria.budget} onChange={update} required placeholder="e.g. 5000" /></label>
          <label>Category<select name="category" value={criteria.category} onChange={update}><option value="">Any category</option>{categories.map((category) => <option key={category.name}>{category.name}</option>)}</select></label>
          <label>Preferred brand<select name="brand" value={criteria.brand} onChange={update}><option value="">Any brand</option>{brands.map((brand) => <option key={brand}>{brand}</option>)}</select></label>
          <label>Minimum rating<select name="rating" value={criteria.rating} onChange={update}><option value="0">Any rating</option><option value="4">4.0+</option><option value="4.5">4.5+</option><option value="4.8">4.8+</option></select></label>
          <label>Preferred colour<select name="colour" value={criteria.colour} onChange={update}><option value="">Any colour</option>{colours.map((colour) => <option key={colour}>{colour}</option>)}</select></label>
          <label className="finder-requirements">Requirements<input name="requirements" value={criteria.requirements} onChange={update} placeholder="Words in product name, brand, or category" /></label>
          <button className="commerce-primary-button" type="submit"><i className="bi bi-stars" aria-hidden="true" /> Find my matches</button>
        </form>
        {error && <p className="form-feedback is-error" role="alert">{error}</p>}

        {results && (
          <section className="finder-results" aria-live="polite">
            <div className="commerce-page-heading"><div><p className="commerce-eyebrow">YOUR MATCHES</p><h2>{results.length ? 'Shortlist, with reasons' : 'No products match yet'}</h2><p>{results.length ? criteria.brand ? `Showing ${criteria.brand} matches where available, plus alternatives from other brands.` : 'These products meet the filters you selected.' : 'Try increasing your budget or loosening a filter.'}</p></div></div>
            {results.length > 0 && (
              <div className="finder-result-grid">
                {results.map((result) => (
                  <article className="finder-result-card" key={result.product.id}>
                    <div className="finder-result-labels">{result.labels.map((label) => <span className="finder-result-label" key={label}>{label}</span>)}</div>
                    <p>{result.reason}</p>
                    <ProductCard
                      product={result.product}
                      isWishlisted={wishlist.includes(result.product.id)}
                      onToggleWishlist={toggleWishlist}
                      onAddToCart={addToCart}
                      showBrand
                      currency="INR"
                      price={result.product.priceInRupees}
                      originalPrice={result.product.originalPriceInRupees}
                      addButtonLabel="Add to cart"
                    />
                  </article>
                ))}
              </div>
            )}
          </section>
        )}
      </div>
    </section>
  )
}

export default SmartProductFinderPage
