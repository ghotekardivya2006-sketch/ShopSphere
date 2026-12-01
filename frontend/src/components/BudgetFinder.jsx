import { useMemo, useState } from 'react'
import ProductCard from './ProductCard.jsx'
import './BudgetFinder.css'

function BudgetFinder({ products, wishlist, onToggleWishlist, onAddToCart }) {
  const [budgetInput, setBudgetInput] = useState('')
  const [appliedBudget, setAppliedBudget] = useState(null)

  const budgetProducts = useMemo(() => {
    if (appliedBudget === null) return []

    return products
      .filter((product) => product.inStock && product.priceInRupees <= appliedBudget)
      .sort((first, second) => {
        const ratingDifference = second.rating - first.rating
        if (ratingDifference !== 0) return ratingDifference

        const firstValueScore = (first.originalPriceInRupees - first.priceInRupees) / first.priceInRupees
        const secondValueScore = (second.originalPriceInRupees - second.priceInRupees) / second.priceInRupees
        return secondValueScore - firstValueScore
      })
  }, [appliedBudget, products])

  const handleSubmit = (event) => {
    event.preventDefault()
    setAppliedBudget(Number(budgetInput))
  }

  return (
    <section className="budget-finder-section" aria-labelledby="budget-finder-heading">
      <div className="container">
        <div className="budget-finder-card">
          <div className="budget-finder-copy">
            <span className="budget-finder-eyebrow"><i className="bi bi-wallet2" aria-hidden="true" /> SMART BUDGET SHOPPING</span>
            <h2 id="budget-finder-heading">Find the Best Products<br />Within Your Budget</h2>
            <p>Tell us what you’d like to spend. We’ll find the top-rated good deals that fit.</p>
            <form className="budget-search-form" onSubmit={handleSubmit}>
              <label className="budget-input-label" htmlFor="shopping-budget">Enter your budget</label>
              <div className="budget-input-row">
                <div className="budget-input-wrap">
                  <span aria-hidden="true">₹</span>
                  <input
                    id="shopping-budget"
                    type="number"
                    min="1"
                    step="1"
                    placeholder="2000"
                    value={budgetInput}
                    onChange={(event) => {
                      setBudgetInput(event.target.value)
                      setAppliedBudget(null)
                    }}
                    required
                  />
                  <span className="budget-input-suffix">INR</span>
                </div>
                <button className="budget-find-button" type="submit">
                  Find products <i className="bi bi-arrow-right" aria-hidden="true" />
                </button>
              </div>
            </form>
            <small className="budget-sort-note">Sorted by customer rating, then best value.</small>
          </div>

          {appliedBudget !== null && (
            <div className="budget-results" aria-live="polite">
              {budgetProducts.length > 0 ? (
                <>
                  <div className="budget-results-heading">
                    <strong>{budgetProducts.length} great finds</strong>
                    <span>under ₹{appliedBudget.toLocaleString('en-IN')}</span>
                  </div>
                  <div className="budget-products-grid">
                    {budgetProducts.map((product) => (
                      <ProductCard
                        key={product.id}
                        product={product}
                        isWishlisted={wishlist.includes(product.id)}
                        onToggleWishlist={onToggleWishlist}
                        onAddToCart={onAddToCart}
                        showBrand
                        currency="INR"
                        price={product.priceInRupees}
                        originalPrice={product.originalPriceInRupees}
                        addButtonLabel="Add to cart"
                      />
                    ))}
                  </div>
                </>
              ) : (
                <div className="budget-empty-state">
                  <span><i className="bi bi-emoji-smile" aria-hidden="true" /></span>
                  <strong>We’re still looking for a match.</strong>
                  <p>Try a little more budget to see what’s in store.</p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  )
}

export default BudgetFinder
