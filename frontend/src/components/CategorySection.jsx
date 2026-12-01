import { Link } from 'react-router-dom'
import { useStore } from '../context/useStore.js'
import './CategorySection.css'

function CategorySection({ categories }) {
  const { recordCategoryInterest } = useStore()

  return (
    <section className="category-section section-pad" id="categories">
      <div className="container">
        <div className="section-title-row">
          <div>
            <p className="section-eyebrow">A little bit of everything</p>
            <h2 className="store-section-title">Find your next favorite.</h2>
          </div>
          <Link className="section-more-link" to="/products#listing-categories">
            All categories <i className="bi bi-arrow-right" aria-hidden="true" />
          </Link>
        </div>
        <div className="category-grid">
          {categories.map((category, index) => (
            <Link className="category-tile" to={`/products?category=${encodeURIComponent(category.name)}#listing-categories`} key={category.name} onClick={() => recordCategoryInterest(category.name)}>
              <img src={category.image} alt="" loading="lazy" />
              <span className="category-tile-overlay" />
              <span className="category-tile-icon"><i className={`bi ${category.icon}`} aria-hidden="true" /></span>
              <span className="category-tile-copy">
                <small>0{index + 1} / CATEGORY</small>
                <strong>{category.name}</strong>
                <span>{typeof category.count === 'number' ? `${category.count} products` : category.count}</span>
              </span>
              <span className="category-tile-arrow"><i className="bi bi-arrow-up-right" aria-hidden="true" /></span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  )
}

export default CategorySection
