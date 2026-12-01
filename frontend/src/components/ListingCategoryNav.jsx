import './ListingCategoryNav.css'

const categoryOrder = [
  'Electronics',
  'Fashion',
  'Beauty and Skincare',
  'Footwear',
  'Watches',
  'Home Appliances',
  'Home and Kitchen',
  'Accessories',
  'Personal Care',
  'Sports and Fitness',
  'Bags and Luggage',
  'Books and Stationery',
]

function ListingCategoryNav({ categories, selectedCategories, onSelectCategory }) {
  const orderedCategories = categoryOrder
    .map((name) => categories.find((category) => category.name === name))
    .filter(Boolean)

  return (
    <section className="listing-category-section" id="listing-categories" aria-label="Shop by category">
      <div className="container">
        <div className="listing-category-heading">
          <div>
            <p className="section-eyebrow">Shop by category</p>
            <h2 className="store-section-title">A good place to start.</h2>
          </div>
          {selectedCategories.length > 0 && (
            <button className="listing-category-reset" type="button" onClick={() => onSelectCategory('')}>
              Show all products
            </button>
          )}
        </div>
        <div className="listing-category-grid">
          {orderedCategories.map((category, index) => {
            const isSelected = selectedCategories.includes(category.name)
            const label = category.name

            return (
              <button
                className={`listing-category-card ${isSelected ? 'is-selected' : ''}`}
                type="button"
                key={category.name}
                aria-pressed={isSelected}
                onClick={() => onSelectCategory(category.name)}
              >
                <img src={category.image} alt="" loading="lazy" />
                <span className="listing-category-overlay" />
                <span className="listing-category-icon"><i className={`bi ${category.icon}`} aria-hidden="true" /></span>
                <span className="listing-category-copy">
                  <small>0{index + 1}</small>
                  <strong>{label}</strong>
                </span>
                <span className="listing-category-arrow"><i className="bi bi-arrow-up-right" aria-hidden="true" /></span>
              </button>
            )
          })}
        </div>
      </div>
    </section>
  )
}

export default ListingCategoryNav
