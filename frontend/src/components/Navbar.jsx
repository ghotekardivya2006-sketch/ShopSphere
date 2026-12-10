import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useStore } from '../context/useStore.js'
import './Navbar.css'

function Navbar({ onSearchChange }) {
  const [menuOpen, setMenuOpen] = useState(false)
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const searchInput = useRef(null)
  const { cartCount, wishlist, account, search, setSearch } = useStore()

  const handleSearch = (event) => {
    if (onSearchChange) onSearchChange(event.target.value)
    else setSearch(event.target.value)
    if (event.target.value && pathname !== '/products') {
      navigate('/products')
    }
  }

  useEffect(() => {
    const handleShortcut = (event) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        searchInput.current?.focus()
      }
    }
    window.addEventListener('keydown', handleShortcut)
    return () => window.removeEventListener('keydown', handleShortcut)
  }, [])

  return (
    <header className="store-header">
      <nav className="store-nav container" aria-label="Main navigation">
        <Link className="store-logo" to="/#home" aria-label="ShopSphere home">
          <span className="store-logo-mark"><i className="bi bi-bag-heart-fill" aria-hidden="true" /></span>
          <span>shop<span className="store-logo-accent">sphere</span><small>GOOD FINDS. GOOD FEELING.</small></span>
        </Link>

        <button
          className="nav-menu-toggle"
          type="button"
          aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((open) => !open)}
        >
          <i className={`bi ${menuOpen ? 'bi-x-lg' : 'bi-list'}`} aria-hidden="true" />
        </button>

        <div className={`store-nav-links ${menuOpen ? 'is-open' : ''}`}>
          <Link to="/#home" onClick={() => setMenuOpen(false)}>Home</Link>
          <Link to="/products" onClick={() => setMenuOpen(false)}>Shop</Link>
          <Link to="/products#listing-categories" onClick={() => setMenuOpen(false)}>Categories</Link>
          <Link to="/dashboard" onClick={() => setMenuOpen(false)}>For You</Link>
          <Link to="/shop-by-your-look" onClick={() => setMenuOpen(false)}>Shop by Your Look</Link>
          <details className="store-nav-more">
            <summary>More</summary>
            <div className="store-nav-submenu">
              <Link to="/market-intelligence" onClick={() => setMenuOpen(false)}>Market Intelligence</Link>
              <Link to="/product-finder" onClick={() => setMenuOpen(false)}>Smart Product Finder</Link>
              <Link to="/rewards" onClick={() => setMenuOpen(false)}>ShopSphere Rewards</Link>
              <Link to="/#flash-sale" onClick={() => setMenuOpen(false)}>Deals</Link>
              <Link to="/#about" onClick={() => setMenuOpen(false)}>About</Link>
              <Link to="/wishlist" onClick={() => setMenuOpen(false)}>Wishlist</Link>
              <Link to="/cart" onClick={() => setMenuOpen(false)}>Cart ({cartCount})</Link>
              <Link to="/orders" onClick={() => setMenuOpen(false)}>My Orders</Link>
              <Link to="/privacy" onClick={() => setMenuOpen(false)}>Privacy settings</Link>
              <Link to="/login" onClick={() => setMenuOpen(false)}>{account ? 'My Account' : 'Login / Register'}</Link>
            </div>
          </details>
        </div>

        <label className="nav-search">
          <i className="bi bi-search" aria-hidden="true" />
          <input
            type="search"
            ref={searchInput}
            placeholder="Search products..."
            aria-label="Search products"
            value={search}
            onChange={handleSearch}
          />
          <kbd>⌘ K</kbd>
        </label>

        <div className="store-nav-actions">
          <Link className="nav-icon-button nav-wishlist" to="/wishlist" aria-label={`Wishlist, ${wishlist.length} items`}>
            <i className="bi bi-heart" aria-hidden="true" />
            {wishlist.length > 0 && <span className="cart-count">{wishlist.length}</span>}
          </Link>
          <Link className="nav-icon-button" to="/cart" aria-label={`Cart, ${cartCount} items`}>
            <i className="bi bi-bag" aria-hidden="true" />
            <span className="cart-count">{cartCount}</span>
          </Link>
          {account
            ? <Link className="nav-avatar" to="/login" aria-label={`Account for ${account.name}`}>{account.name.slice(0, 1).toUpperCase()}</Link>
            : <Link className="nav-login-link" to="/login"><i className="bi bi-person" aria-hidden="true" /> Login</Link>}
        </div>
      </nav>
    </header>
  )
}

export default Navbar
