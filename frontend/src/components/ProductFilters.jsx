import { useMemo, useState } from 'react'
import './ProductFilters.css'

function ProductFilters({
  categories,
  brands,
  brandDirectory = [],
  filters,
  onChange,
  onClear,
  resultCount,
}) {
  const [brandSearch, setBrandSearch] = useState('')
  const brandChoices = useMemo(() => {
    const choices = brandDirectory.length ? brandDirectory : brands.map((name) => ({ name, count: 0, brandId: name }))
    const term = brandSearch.trim().toLocaleLowerCase()
    return choices.filter((brand) => brand.name.toLocaleLowerCase().includes(term))
  }, [brandDirectory, brands, brandSearch])

  const toggleArrayValue = (key, value) => {
    const currentValues = filters[key]
    onChange(key, currentValues.includes(value)
      ? currentValues.filter((item) => item !== value)
      : [...currentValues, value])
  }

  return (
    <aside className="product-filters" aria-label="Product filters">
      <div className="filter-heading">
        <div>
          <h2><i className="bi bi-sliders2" aria-hidden="true" /> Filters</h2>
          <span>{resultCount} matching items</span>
        </div>
        <button type="button" onClick={onClear}>Clear all</button>
      </div>

      <fieldset className="filter-group">
        <legend>Category</legend>
        {categories.map((category) => (
          <label className="filter-check-row" key={category.name}>
            <input
              type="checkbox"
              checked={filters.categories.includes(category.name)}
              onChange={() => toggleArrayValue('categories', category.name)}
            />
            <span>{category.name}</span>
          </label>
        ))}
      </fieldset>

      <fieldset className="filter-group">
        <legend>Price range <span>(₹)</span></legend>
        <div className="price-range-inputs">
          <label>
            <span className="visually-hidden">Minimum price in rupees</span>
            <input
              type="number"
              min="0"
              placeholder="Min"
              value={filters.minPrice}
              onChange={(event) => onChange('minPrice', event.target.value)}
            />
          </label>
          <span>to</span>
          <label>
            <span className="visually-hidden">Maximum price in rupees</span>
            <input
              type="number"
              min="0"
              placeholder="Max"
              value={filters.maxPrice}
              onChange={(event) => onChange('maxPrice', event.target.value)}
            />
          </label>
        </div>
      </fieldset>

      <fieldset className="filter-group filter-brands">
        <legend>Brand ({brandChoices.length})</legend>
        <label className="brand-filter-search">
          <span className="visually-hidden">Search brands</span>
          <input type="search" value={brandSearch} maxLength="100" onChange={(event) => setBrandSearch(event.target.value)} placeholder="Search brand" />
          <i className="bi bi-search" aria-hidden="true" />
        </label>
        {brandChoices.length
          ? brandChoices.map((brand) => (
          <label className="filter-check-row" key={brand.brandId}>
            <input
              type="checkbox"
              checked={filters.brands.includes(brand.name)}
              onChange={() => toggleArrayValue('brands', brand.name)}
            />
            <span>{brand.name}</span>
            <small>{brand.count}</small>
          </label>
          ))
          : <p className="brand-filter-empty">No matching brands.</p>}
      </fieldset>

      <fieldset className="filter-group">
        <legend>Customer rating</legend>
        {[
          { value: 0, label: 'Any rating' },
          { value: 4, label: '4 stars & up' },
          { value: 4.5, label: '4.5 stars & up' },
        ].map((rating) => (
          <label className="filter-check-row" key={rating.value}>
            <input
              type="radio"
              name="minimum-rating"
              checked={filters.minRating === rating.value}
              onChange={() => onChange('minRating', rating.value)}
            />
            <span>{rating.label}</span>
          </label>
        ))}
      </fieldset>

      <fieldset className="filter-group filter-group-last">
        <legend>Availability</legend>
        <label className="filter-check-row">
          <input
            type="checkbox"
            checked={filters.inStockOnly}
            onChange={(event) => onChange('inStockOnly', event.target.checked)}
          />
          <span>In stock only</span>
        </label>
      </fieldset>
    </aside>
  )
}

export default ProductFilters
