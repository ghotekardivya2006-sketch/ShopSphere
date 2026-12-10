import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useStore } from '../context/useStore.js'
import { apiRequest } from '../data/apiClient.js'
import { isDemoMode } from '../data/demoMode.js'
import './CommercePages.css'

function AccountPage() {
  const location = useLocation()
  const navigate = useNavigate()
  const isRegister = location.pathname === '/register'
  const { products, account, saveAccount, clearAccount, updateAccountProfile, wishlist, cart, activity } = useStore()
  const [authenticatedCustomer, setAuthenticatedCustomer] = useState(null)
  const [name, setName] = useState(account?.name || '')
  const [email, setEmail] = useState(account?.email || '')
  const [password, setPassword] = useState('')
  const [profileForm, setProfileForm] = useState({ name: '', phone: '', address: '' })
  const [passwordForm, setPasswordForm] = useState({ currentPassword: '', newPassword: '' })
  const [cartHistory, setCartHistory] = useState([])
  const [authLoading, setAuthLoading] = useState(true)
  const [profileBusy, setProfileBusy] = useState(false)
  const [passwordBusy, setPasswordBusy] = useState(false)
  const [profileMessage, setProfileMessage] = useState('')
  const [passwordMessage, setPasswordMessage] = useState('')
  const [activityError, setActivityError] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [logoutBusy, setLogoutBusy] = useState(false)

  useEffect(() => {
    if (isDemoMode) return undefined
    let active = true
    apiRequest('/api/auth/profile')
      .then(async ({ profile }) => {
        if (!active) return
        setAuthenticatedCustomer(profile)
        setProfileForm({ name: profile.name, phone: profile.phone || '', address: profile.address || '' })
        try {
          const { activity: events } = await apiRequest('/api/auth/activity')
          if (active) setCartHistory(events)
        } catch (activityRequestError) {
          if (active && activityRequestError.status !== 401) setActivityError(activityRequestError.message)
        }
      })
      .catch((requestError) => {
        if (requestError.status !== 401 && active) setError(requestError.message)
      })
      .finally(() => { if (active) setAuthLoading(false) })
    return () => { active = false }
  }, [])

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (isDemoMode) {
      setError('Customer authentication is not available in Demo Mode. You can shop and check out as a guest.')
      return
    }
    setError('')
    setBusy(true)
    let credentialsAccepted = false
    try {
      const data = await apiRequest(`/api/auth/${isRegister ? 'register' : 'login'}`, {
        method: 'POST',
        body: JSON.stringify({ name, email, password }),
      })
      credentialsAccepted = true
      setPassword('')
      await saveAccount(data.customer)
      setAuthenticatedCustomer(data.customer)
      const requestedPath = new URLSearchParams(location.search).get('next')
      const nextPath = requestedPath?.startsWith('/') && !requestedPath.startsWith('//') ? requestedPath : '/login'
      navigate(nextPath, { replace: true })
    } catch (requestError) {
      setError(credentialsAccepted && requestError.status === 401
        ? 'Your credentials were accepted, but this browser could not verify the ShopSphere session cookie. Use same-site custom domains for the frontend and API, then sign in again.'
        : requestError.message)
    } finally {
      setBusy(false)
    }
  }

  const handleProfileSubmit = async (event) => {
    event.preventDefault()
    setProfileMessage('')
    setError('')
    setProfileBusy(true)
    try {
      const { profile, message } = await apiRequest('/api/auth/profile', {
        method: 'PATCH',
        body: JSON.stringify(profileForm),
      })
      setAuthenticatedCustomer(profile)
      setProfileForm({ name: profile.name, phone: profile.phone || '', address: profile.address || '' })
      updateAccountProfile(profile)
      setProfileMessage(message)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setProfileBusy(false)
    }
  }

  const handlePasswordSubmit = async (event) => {
    event.preventDefault()
    setPasswordMessage('')
    setError('')
    setPasswordBusy(true)
    try {
      const { message } = await apiRequest('/api/auth/change-password', {
        method: 'POST',
        body: JSON.stringify(passwordForm),
      })
      setPasswordForm({ currentPassword: '', newPassword: '' })
      setPasswordMessage(message)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setPasswordBusy(false)
    }
  }

  const handleSignOut = async () => {
    setError('')
    setLogoutBusy(true)
    try {
      await apiRequest('/api/auth/logout', { method: 'POST' })
      clearAccount()
      setAuthenticatedCustomer(null)
      navigate('/', { replace: true })
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setLogoutBusy(false)
    }
  }

  if (isDemoMode) {
    return (
      <section className="commerce-page-section">
        <div className="container">
          <div className="account-form-card">
            <span className="account-profile-avatar"><i className="bi bi-person" aria-hidden="true" /></span>
            <p className="commerce-eyebrow">DEMO MODE</p>
            <h1>Customer sign-in is unavailable</h1>
            <p className="account-form-intro">This Vercel demo works without the Railway backend. Guest checkout and local demo orders are available, but accounts, profile updates, and password changes require the live backend.</p>
            <div className="account-profile-links">
              <Link className="commerce-primary-button" to="/products">Browse products</Link>
              <Link className="commerce-primary-button" to="/cart">View cart</Link>
              <Link className="commerce-primary-button" to="/orders">Demo order history</Link>
            </div>
          </div>
        </div>
      </section>
    )
  }

  if (authLoading && !authenticatedCustomer) {
    return <section className="commerce-page-section"><div className="container"><p role="status">Checking your ShopSphere account…</p></div></section>
  }

  if (authenticatedCustomer) {
    return (
      <section className="commerce-page-section">
        <div className="container">
          <div className="account-dashboard">
            <header className="account-dashboard-header">
              <span className="account-profile-avatar">{authenticatedCustomer.name.slice(0, 1).toUpperCase()}</span>
              <p className="commerce-eyebrow">SHOPSPHERE ACCOUNT</p>
              <h1>Hello, {authenticatedCustomer.name}.</h1>
              <p>{authenticatedCustomer.email}</p>
              <small>Registered {authenticatedCustomer.createdAt ? new Date(authenticatedCustomer.createdAt).toLocaleDateString('en-IN') : '—'} · Last login {authenticatedCustomer.lastLoginAt ? new Date(authenticatedCustomer.lastLoginAt).toLocaleString('en-IN') : '—'}</small>
              <p className="account-demo-note">Profile, cart, wishlist, and recently viewed products synchronize to your customer record in MongoDB. Activity history is retained only when you opt in to account analytics.</p>
              <nav className="account-profile-links" aria-label="Your ShopSphere account">
                <Link className="commerce-primary-button" to="/orders">My orders <i className="bi bi-arrow-right" aria-hidden="true" /></Link>
                <Link className="commerce-primary-button" to="/wishlist">Wishlist ({wishlist.length})</Link>
                <Link className="commerce-primary-button" to="/cart">Cart ({cart.length})</Link>
                <button className="account-signout-button" type="button" onClick={handleSignOut} disabled={logoutBusy}>
                  <i className={`bi ${logoutBusy ? 'bi-arrow-repeat' : 'bi-box-arrow-right'}`} aria-hidden="true" />
                  {logoutBusy ? 'Signing out…' : 'Sign Out'}
                </button>
              </nav>
            </header>
            {error && <p className="form-feedback is-error" role="alert">{error}</p>}
            <div className="account-dashboard-grid">
              <section className="account-panel">
                <h2>My profile</h2>
                <form onSubmit={handleProfileSubmit}>
                  <label>Your name<input value={profileForm.name} onChange={(event) => setProfileForm((current) => ({ ...current, name: event.target.value }))} minLength="2" maxLength="100" required /></label>
                  <label>Email address<input value={authenticatedCustomer.email} type="email" readOnly /></label>
                  <label>Phone number<input type="tel" value={profileForm.phone} onChange={(event) => setProfileForm((current) => ({ ...current, phone: event.target.value }))} minLength="8" maxLength="18" /></label>
                  <label>Delivery address<textarea value={profileForm.address} onChange={(event) => setProfileForm((current) => ({ ...current, address: event.target.value }))} minLength="8" maxLength="500" rows="3" /></label>
                  <button className="commerce-primary-button" type="submit" disabled={profileBusy}>{profileBusy ? 'Saving…' : 'Save profile'}</button>
                </form>
                {profileMessage && <p className="account-success" role="status">{profileMessage}</p>}
              </section>
              <section className="account-panel">
                <h2>Change password</h2>
                <form onSubmit={handlePasswordSubmit}>
                  <label>Current password<input type="password" autoComplete="current-password" value={passwordForm.currentPassword} onChange={(event) => setPasswordForm((current) => ({ ...current, currentPassword: event.target.value }))} maxLength="128" required /></label>
                  <label>New password<input type="password" autoComplete="new-password" value={passwordForm.newPassword} onChange={(event) => setPasswordForm((current) => ({ ...current, newPassword: event.target.value }))} minLength="10" maxLength="128" required /></label>
                  <button className="commerce-primary-button" type="submit" disabled={passwordBusy}>{passwordBusy ? 'Updating…' : 'Update password'}</button>
                </form>
                {passwordMessage && <p className="account-success" role="status">{passwordMessage}</p>}
              </section>
              <section className="account-panel">
                <h2>Recently viewed</h2>
                {activity.recentlyViewed.length
                  ? <ul className="account-activity-list">{activity.recentlyViewed.map((productId) => {
                    const product = products.find((item) => item.id === productId)
                    return product ? <li key={productId}><Link to={`/products/${product.id}`}>{product.name}</Link></li> : null
                  })}</ul>
                  : <p className="account-muted">Products you view while signed in will appear here.</p>}
              </section>
              <section className="account-panel">
                <h2>Cart activity history</h2>
                <p className="account-muted">This event history is available only when account analytics consent is enabled and is subject to retention limits.</p>
                {activityError && <p className="form-feedback is-error" role="alert">{activityError}</p>}
                {cartHistory.length
                  ? <ul className="account-activity-list">{cartHistory.map((event) => {
                    const product = products.find((item) => item.id === event.productId)
                    return <li key={event._id || `${event.eventType}-${event.occurredAt}`}>
                      <span>{event.eventType.replaceAll('_', ' ')}{product ? ` · ${product.name}` : ''}</span>
                      <time dateTime={event.occurredAt}>{new Date(event.occurredAt).toLocaleString('en-IN')}</time>
                    </li>
                  })}</ul>
                  : <p className="account-muted">No retained, consented cart activity is available.</p>}
              </section>
            </div>
          </div>
        </div>
      </section>
    )
  }

  return (
    <section className="commerce-page-section">
      <div className="container">
        <div className="account-form-card">
          <span className="account-profile-avatar"><i className="bi bi-person" aria-hidden="true" /></span>
          <p className="commerce-eyebrow">YOUR SHOPSPHERE ACCOUNT</p>
          <h1>{isRegister ? 'Create your account' : 'Welcome back'}</h1>
          <p className="account-form-intro">Passwords are hashed on the server. Your session is held in an httpOnly cookie.</p>
          {error && <p className="form-feedback is-error" role="alert">{error}</p>}
          <form onSubmit={handleSubmit}>
            {isRegister && (
              <label>
                Your name
                <input value={name} onChange={(event) => setName(event.target.value)} autoComplete="name" minLength="2" maxLength="100" required />
              </label>
            )}
            <label>
              Email address
              <input type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" maxLength="254" required />
            </label>
            <label>
              Password
              <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete={isRegister ? 'new-password' : 'current-password'} minLength="10" maxLength="128" required />
            </label>
            <button className="commerce-primary-button" type="submit" disabled={busy}>{busy ? 'Please wait…' : isRegister ? 'Create account' : 'Login'} <i className="bi bi-arrow-right" aria-hidden="true" /></button>
          </form>
          <p className="account-form-switch">
            {isRegister ? 'Already tried the demo?' : 'New to the demo?'}{' '}
            <Link to={isRegister ? '/login' : '/register'}>{isRegister ? 'Sign in' : 'Create a profile'}</Link>
          </p>
          <p className="account-security-note"><i className="bi bi-shield-lock" aria-hidden="true" /> Passwords are never stored in browser localStorage. Authentication requires the ShopSphere API and MongoDB to be running.</p>
        </div>
      </div>
    </section>
  )
}

export default AccountPage
