import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import AnnouncementBar from '../components/AnnouncementBar.jsx'
import BudgetFinder from '../components/BudgetFinder.jsx'
import Footer from '../components/Footer.jsx'
import ListingCategoryNav from '../components/ListingCategoryNav.jsx'
import Navbar from '../components/Navbar.jsx'
import ProductCard from '../components/ProductCard.jsx'
import ProductFilters from '../components/ProductFilters.jsx'
import { useStore } from '../context/useStore.js'
import { apiRequest } from '../data/apiClient.js'
import { filterCatalogueProducts } from '../data/catalogueFiltering.js'
import { isDemoMode } from '../data/demoMode.js'
import './ProductListingPage.css'

const initialFilters = {
  categories: [],
  minPrice: '',
  maxPrice: '',
  brands: [],
  minRating: 0,
  inStockOnly: false,
}

const productsPerPage = 8

function ProductListingPage() {
  const { products: featuredProducts, categories, brands, brandDirectory, search, setSearch, wishlist, addToCart, toggleWishlist, recordCategoryInterest } = useStore()
  const [searchParams, setSearchParams] = useSearchParams()
  const initialCategory = searchParams.get('category')
  const initialBrand = searchParams.get('brand')
  const [filters, setFilters] = useState(() => ({
    ...initialFilters,
    categories: initialCategory ? [initialCategory] : [],
    brands: initialBrand ? initialBrand.split(',').map((brand) => brand.trim()).filter(Boolean) : [],
  }))
  const [sortBy, setSortBy] = useState('popular')
  const [page, setPage] = useState(1)
  const [catalogue, setCatalogue] = useState({ products: [], total: 0, pages: 0 })
  const [catalogueError, setCatalogueError] = useState('')
  const [catalogueLoading, setCatalogueLoading] = useState(true)
  const [comparedIds, setComparedIds] = useState([])
  const [compareOpen, setCompareOpen] = useState(false)
  const [comparisonMessage, setComparisonMessage] = useState('')
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false)

  const query = useMemo(() => {
    const params = new URLSearchParams({ page: String(page), pageSize: String(productsPerPage), sort: sortBy })
    if (search.trim()) params.set('q', search.trim())
    if (filters.categories.length) params.set('category', filters.categories.join(','))
    if (filters.brands.length) params.set('brand', filters.brands.join(','))
    if (filters.minPrice !== '') params.set('minPrice', filters.minPrice)
    if (filters.maxPrice !== '') params.set('maxPrice', filters.maxPrice)
    if (filters.minRating > 0) params.set('minRating', String(filters.minRating))
    if (filters.inStockOnly) params.set('inStock', 'true')
    return params.toString()
  }, [filters, page, search, sortBy])

  const demoCatalogue = useMemo(() => {
    if (!isDemoMode) return null
    const params = new URLSearchParams(query)
    return filterCatalogueProducts(featuredProducts, {
      search: params.get('q') || '',
      filters: {
        categories: params.get('category')?.split(',') || [],
        brands: params.get('brand')?.split(',') || [],
        minPrice: params.get('minPrice') || '',
        maxPrice: params.get('maxPrice') || '',
        minRating: Number(params.get('minRating')) || 0,
        inStockOnly: params.get('inStock') === 'true',
      },
      sortBy: params.get('sort') || 'popular',
      page: Number(params.get('page')) || 1,
      pageSize: productsPerPage,
    })
  }, [featuredProducts, query])

  useEffect(() => {
    let active = true
    if (isDemoMode) return undefined

    const timeoutId = window.setTimeout(() => {
      setCatalogueLoading(true)
      setCatalogueError('')
      apiRequest(`/api/products?${query}`)
        .then((result) => {
          if (active) setCatalogue({ products: result.products, total: result.total, pages: result.pages })
        })
        .catch((error) => {
          if (active) setCatalogueError(error.message)
        })
        .finally(() => {
          if (active) setCatalogueLoading(false)
        })
    }, search.trim() ? 200 : 0)
    return () => {
      active = false
      window.clearTimeout(timeoutId)
    }
  }, [query, search])

  const currentCatalogue = isDemoMode ? demoCatalogue : catalogue
  const currentCatalogueError = isDemoMode ? '' : catalogueError
  const currentCatalogueLoading = !isDemoMode && catalogueLoading
  const products = currentCatalogue.products
  const totalProducts = currentCatalogue.total

  const comparedProducts = useMemo(() => {
    const byId = new Map([...featuredProducts, ...products].map((product) => [product.id, product]))
    return comparedIds.map((id) => byId.get(id)).filter(Boolean)
  }, [comparedIds, featuredProducts, products])

  const updateFilter = (key, value) => {
    setPage(1)
    setFilters((current) => ({ ...current, [key]: value }))
    if (key === 'brands') {
      const params = new URLSearchParams(searchParams)
      if (value.length) params.set('brand', value.join(','))
      else params.delete('brand')
      setSearchParams(params, { replace: true })
    }
  }

  const updateSearch = (value) => {
    setPage(1)
    setSearch(value)
  }

  const clearFilters = () => {
    setFilters(initialFilters)
    setSearchParams({})
    setSearch('')
    setSortBy('popular')
    setPage(1)
    setComparisonMessage('')
  }

  const selectCategory = (category) => {
    if (category) recordCategoryInterest(category)
    if (!category) {
      updateFilter('categories', [])
      return
    }

    const selected = filters.categories.includes(category) ? [] : [category]
    updateFilter('categories', selected)
    const params = new URLSearchParams(searchParams)
    if (selected.length) params.set('category', selected[0])
    else params.delete('category')
    setSearchParams(params, { replace: true })
  }

  const toggleCompare = (productId) => {
    if (comparedIds.includes(productId)) {
      setComparedIds((current) => current.filter((id) => id !== productId))
      setComparisonMessage('')
      return
    }

    if (comparedIds.length >= 3) {
      setComparisonMessage('Compare up to 3 products at a time. Remove one to add another.')
      return
    }

    setComparedIds((current) => [...current, productId])
    setComparisonMessage('')
  }

  return (
    <>
      <AnnouncementBar />
      <Navbar onSearchChange={updateSearch} />
      <main className="listing-page">
        <section className="listing-page-hero">
          <div className="container listing-page-hero-content">
            <div className="listing-breadcrumb">
              <Link to="/">Home</Link>
              <i className="bi bi-chevron-right" aria-hidden="true" />
              <span>All products</span>
            </div>
            <div className="listing-page-title-row">
              <p className="listing-eyebrow"><span /> THE SHOPSPHERE EDIT</p>
              <h1>Explore All Products</h1>
              <p className="listing-subtitle">Find everything you love in one place.</p>
              <div className="listing-total-count">
                <strong>{totalProducts}</strong>
                <span>products in the catalogue</span>
              </div>
            </div>
          </div>
        </section>

        <ListingCategoryNav
          categories={categories}
          selectedCategories={filters.categories}
          onSelectCategory={selectCategory}
        />

        <section className="listing-catalog-section" id="product-grid">
          <div className="container">
            <div className="catalog-heading-row">
              <div>
                <p className="section-eyebrow">Good finds, all together</p>
                <h2 className="store-section-title">Shop all products</h2>
              </div>
              <div className="catalog-controls">
                <span className="catalog-result-count">
                  Showing <strong>{products.length ? (page - 1) * productsPerPage + 1 : 0}–{Math.min(page * productsPerPage, totalProducts)}</strong> of <strong>{totalProducts}</strong> products
                </span>
                <label className="catalog-sort">
                  <span>Sort by</span>
                  <select value={sortBy} onChange={(event) => {
                    setPage(1)
                    setSortBy(event.target.value)
                  }} aria-label="Sort products">
                    <option value="popular">Most Popular</option>
                    <option value="bestselling">Best Selling</option>
                    <option value="price-asc">Price: Low to High</option>
                    <option value="price-desc">Price: High to Low</option>
                    <option value="rating">Highest Rated</option>
                    <option value="newest">New Arrivals</option>
                    <option value="discount">Largest listed discount</option>
                  </select>
                </label>
                <button
                  className="catalog-filter-toggle"
                  type="button"
                  aria-expanded={mobileFiltersOpen}
                  onClick={() => setMobileFiltersOpen((open) => !open)}
                >
                  <i className="bi bi-sliders2" aria-hidden="true" />
                  {mobileFiltersOpen ? 'Hide filters' : 'Filters'}
                </button>
              </div>
            </div>

            <div className="catalog-layout">
              <div className={`catalog-sidebar ${mobileFiltersOpen ? 'is-open' : ''}`}>
                <ProductFilters
                  categories={categories}
                  brands={brands}
                  brandDirectory={brandDirectory}
                  filters={filters}
                  onChange={updateFilter}
                  onClear={clearFilters}
                  resultCount={currentCatalogue.total}
                />
              </div>
              <div className="catalog-results">
                <div className="active-filter-bar">
                  <span>
                    <i className="bi bi-grid-3x3-gap" aria-hidden="true" />
                    {search
                      ? `Results for “${search}”`
                      : filters.brands.length
                        ? `Brand: ${filters.brands.join(', ')}`
                      : filters.categories.length
                        ? `Category: ${filters.categories.join(', ')}`
                        : 'Curated for your everyday'}
                  </span>
                  <button type="button" onClick={clearFilters}>
                    Clear filters <i className="bi bi-x" aria-hidden="true" />
                  </button>
                </div>

                <p className="catalogue-sample-disclaimer">
                  Sample catalogue listings for UI demonstration. Verify exact models, seller authorization, current stock, price history and warranties before offering products for sale. Brand names identify sample listing entries and do not imply official partnerships.
                </p>
                {currentCatalogueError && <p className="listing-empty-state" role="alert">{currentCatalogueError}</p>}
                {currentCatalogueLoading && <p role="status">Loading products from ShopSphere catalogue…</p>}
                {!currentCatalogueLoading && !currentCatalogueError && products.length > 0 ? (
                  <>
                    <div className="listing-product-grid">
                      {products.map((product) => (
                        <ProductCard
                          key={product.id}
                          product={product}
                          isWishlisted={wishlist.includes(product.id)}
                          onToggleWishlist={toggleWishlist}
                          onAddToCart={addToCart}
                          showBrand
                          currency="INR"
                          price={product.priceInRupees}
                          originalPrice={product.originalPriceInRupees}
                          addButtonLabel="Add to cart"
                          isCompared={comparedIds.includes(product.id)}
                          onToggleCompare={toggleCompare}
                        />
                      ))}
                    </div>
                    <div className="load-more-wrap">
                      <button className="load-more-button" type="button" disabled={page <= 1} onClick={() => setPage((current) => current - 1)}>Previous</button>
                      <span>Page {page} of {currentCatalogue.pages || 1}</span>
                      <button className="load-more-button" type="button" disabled={page >= currentCatalogue.pages} onClick={() => setPage((current) => current + 1)}>Next</button>
                    </div>
                  </>
                ) : !currentCatalogueLoading && !currentCatalogueError ? (
                  <div className="listing-empty-state">
                    <span><i className="bi bi-search" aria-hidden="true" /></span>
                    <h3>No Products Found</h3>
                    <p>{totalProducts === 0
                      ? 'The ShopSphere catalogue currently has no active products. Please check back after the store catalogue is populated.'
                      : filters.brands.length
                      ? `There are no active products for ${filters.brands.join(', ')} with the selected filters. Try another brand or clear filters.`
                      : 'Try a different search or clear some filters to see more good finds.'}</p>
                    <button type="button" onClick={clearFilters}>Clear all filters</button>
                  </div>
                ) : null}
              </div>
            </div>
          </div>
        </section>

        <BudgetFinder
          products={featuredProducts}
          wishlist={wishlist}
          onToggleWishlist={toggleWishlist}
          onAddToCart={addToCart}
        />
      </main>
      <Footer />

      {comparedProducts.length > 0 && (
        <div className="compare-dock" role="region" aria-label="Product comparison">
          <div className="compare-dock-copy">
            <span className="compare-dock-icon"><i className="bi bi-arrow-left-right" aria-hidden="true" /></span>
            <span><strong>{comparedProducts.length} selected</strong><small>Compare your good finds</small></span>
          </div>
          <div className="compare-dock-products">
            {comparedProducts.map((product) => (
              <span key={product.id}>
                {product.name}
                <button type="button" aria-label={`Remove ${product.name} from comparison`} onClick={() => toggleCompare(product.id)}>
                  <i className="bi bi-x" aria-hidden="true" />
                </button>
              </span>
            ))}
          </div>
          <button
            className="compare-dock-action"
            type="button"
            disabled={comparedProducts.length < 2}
            onClick={() => setCompareOpen((open) => !open)}
          >
            {compareOpen ? 'Hide comparison' : 'Compare now'}
          </button>
          <button className="compare-dock-clear" type="button" onClick={() => {
            setComparedIds([])
            setCompareOpen(false)
            setComparisonMessage('')
          }}>
            Clear
          </button>
          {comparisonMessage && <span className="compare-live-message" role="status">{comparisonMessage}</span>}
        </div>
      )}

      {compareOpen && comparedProducts.length > 1 && (
        <section className="compare-panel" aria-label="Product comparison details">
          <div className="compare-panel-heading">
            <h2>Compare your picks</h2>
            <button type="button" aria-label="Close comparison" onClick={() => setCompareOpen(false)}>
              <i className="bi bi-x-lg" aria-hidden="true" />
            </button>
          </div>
          <div className="compare-panel-grid">
            {comparedProducts.map((product) => (
              <article key={product.id}>
                <img src={product.image} alt="" />
                <strong>{product.name}</strong>
                <span>{product.brand}</span>
                <b>₹{product.priceInRupees.toLocaleString('en-IN')}</b>
                <small><i className="bi bi-star-fill" aria-hidden="true" /> {product.rating} · {product.reviews} reviews</small>
                <small>{product.inStock ? 'In stock' : 'Currently unavailable'}</small>
              </article>
            ))}
          </div>
        </section>
      )}
    </>
  )
}

export default ProductListingPage
