import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import './BrandShowcase.css'

function BrandCard({ brand }) {
  const [logoFailed, setLogoFailed] = useState(false)

  return (
    <Link
      className={`brand-showcase-card ${brand.count ? '' : 'is-unavailable'}`}
      to={`/products?brand=${encodeURIComponent(brand.name)}`}
      aria-label={`Shop ${brand.name}, ${brand.count} products`}
    >
      <span className="brand-showcase-logo">
        {brand.logoUrl && !logoFailed
          ? <img src={brand.logoUrl} alt={`${brand.name} logo`} loading="lazy" onError={() => setLogoFailed(true)} />
          : <span aria-hidden="true">{brand.name}</span>}
      </span>
      <strong>{brand.name}</strong>
      <small>{brand.count} {brand.count === 1 ? 'product' : 'products'}</small>
    </Link>
  )
}

function BrandShowcase({ brands = [], limit }) {
  const [search, setSearch] = useState('')
  const shownBrands = useMemo(() => {
    const term = search.trim().toLocaleLowerCase()
    const matches = brands.filter((brand) => !term || brand.name.toLocaleLowerCase().includes(term))
    return limit && !term ? matches.filter((brand) => brand.featured).slice(0, limit) : matches
  }, [brands, limit, search])

  return (
    <section className="brand-showcase-section" aria-labelledby="brand-showcase-title">
      <div className="container">
        <div className="brand-showcase-heading">
          <div>
            <p className="section-eyebrow">Good names, good finds</p>
            <h2 id="brand-showcase-title">Shop by Popular Brands</h2>
            <p>Explore current ShopSphere listings from brands you know.</p>
          </div>
          <Link className="brand-showcase-all" to="/brands">View all brands <i className="bi bi-arrow-up-right" aria-hidden="true" /></Link>
        </div>
        <label className="brand-showcase-search">
          <i className="bi bi-search" aria-hidden="true" />
          <span className="visually-hidden">Search brands</span>
          <input
            type="search"
            value={search}
            maxLength="100"
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search a brand"
            aria-label="Search brands"
          />
          {search && <button type="button" onClick={() => setSearch('')} aria-label="Clear brand search"><i className="bi bi-x-lg" /></button>}
        </label>
        {shownBrands.length
          ? <div className="brand-showcase-grid">{shownBrands.map((brand) => <BrandCard key={brand.brandId} brand={brand} />)}</div>
          : <p className="brand-showcase-empty" role="status">No brands match “{search}”. Try another brand name.</p>}
      </div>
    </section>
  )
}

export default BrandShowcase
