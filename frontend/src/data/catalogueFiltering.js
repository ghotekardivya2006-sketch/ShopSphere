function normalize(value) {
  return String(value || '').trim().toLowerCase()
}

export function filterCatalogueProducts(products, options = {}) {
  const search = normalize(options.search)
  const filters = options.filters || {}
  const categories = new Set((filters.categories || []).map(normalize))
  const brands = new Set((filters.brands || []).map(normalize))
  const minPrice = filters.minPrice === '' || filters.minPrice === undefined ? null : Number(filters.minPrice)
  const maxPrice = filters.maxPrice === '' || filters.maxPrice === undefined ? null : Number(filters.maxPrice)
  const minRating = Number(filters.minRating) || 0

  const filtered = products.filter((product) => {
    const category = normalize(product.category)
    const brand = normalize(product.brandName || product.brand)
    const price = Number(product.priceInRupees)
    const searchable = [
      product.name,
      product.brandName,
      product.brand,
      product.category,
      ...(product.tags || []),
    ].map(normalize).join(' ')

    return (!search || searchable.includes(search))
      && (!categories.size || categories.has(category))
      && (!brands.size || brands.has(brand))
      && (minPrice === null || price >= minPrice)
      && (maxPrice === null || price <= maxPrice)
      && Number(product.rating || 0) >= minRating
      && (!filters.inStockOnly || product.inStock)
  })

  const sorters = {
    popular: (first, second) => (second.popularity || 0) - (first.popularity || 0)
      || (second.purchases || 0) - (first.purchases || 0),
    bestselling: (first, second) => (second.purchases || 0) - (first.purchases || 0)
      || (second.popularity || 0) - (first.popularity || 0),
    'price-asc': (first, second) => first.priceInRupees - second.priceInRupees,
    'price-desc': (first, second) => second.priceInRupees - first.priceInRupees,
    rating: (first, second) => (second.rating || 0) - (first.rating || 0)
      || (second.reviews || 0) - (first.reviews || 0),
    newest: (first, second) => (second.arrivalOrder || 0) - (first.arrivalOrder || 0),
    discount: (first, second) => (second.discount || 0) - (first.discount || 0),
  }
  filtered.sort(sorters[options.sortBy] || sorters.popular)

  const pageSize = Math.max(1, Number(options.pageSize) || 8)
  const page = Math.max(1, Number(options.page) || 1)
  const total = filtered.length
  const pages = Math.ceil(total / pageSize)
  const start = (page - 1) * pageSize

  return {
    products: filtered.slice(start, start + pageSize),
    total,
    page,
    pageSize,
    pages,
  }
}
