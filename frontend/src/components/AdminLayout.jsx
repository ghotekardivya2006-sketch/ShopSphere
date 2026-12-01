import { useEffect, useState } from 'react'
import { Link, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { apiRequest } from '../data/apiClient.js'
import '../pages/AdminPages.css'

function AdminLayout() {
  const [access, setAccess] = useState({ status: 'checking', message: '' })
  const [logoutError, setLogoutError] = useState('')
  const location = useLocation()
  const navigate = useNavigate()

  useEffect(() => {
    let active = true
    apiRequest('/api/owner/auth/me')
      .then(() => {
        if (active) setAccess({ status: 'allowed', message: '' })
      })
      .catch((error) => {
        if (active) setAccess({
          status: error.status === 401 ? 'signed-out' : 'unavailable',
          message: error.status === 401 ? '' : error.message,
        })
      })
    return () => { active = false }
  }, [])

  if (access.status === 'checking') {
    return <main className="admin-state-page"><p role="status">Verifying administrator access…</p></main>
  }
  if (access.status === 'signed-out' || access.status === 'forbidden') {
    return <Navigate to={`/admin/login?${access.status === 'forbidden' ? 'denied=1' : `next=${encodeURIComponent(location.pathname)}`}`} replace />
  }
  if (access.status === 'unavailable') {
    return <main className="admin-state-page"><div role="alert"><h1>Admin access could not be verified</h1><p>{access.message}</p><Link to="/admin/login">Return to admin sign in</Link></div></main>
  }

  const signOut = async () => {
    setLogoutError('')
    try {
      await apiRequest('/api/owner/auth/logout', { method: 'POST' })
      navigate('/admin/login', { replace: true })
    } catch (error) {
      setLogoutError(error.message)
    }
  }

  return (
    <div className="admin-shell">
      <aside className="admin-sidebar">
        <Link className="admin-brand" to="/admin/dashboard"><span>SS</span><strong>ShopSphere<small>OWNER CONSOLE</small></strong></Link>
        <nav aria-label="Owner dashboard">
          <Link to="/admin/dashboard" className={location.pathname === '/admin/dashboard' ? 'is-active' : ''}><i className="bi bi-grid-1x2" /> Overview</Link>
          <Link to="/admin/customers" className={location.pathname.startsWith('/admin/customers') ? 'is-active' : ''}><i className="bi bi-people" /> Customers</Link>
          <Link to="/admin/products" className={location.pathname === '/admin/products' ? 'is-active' : ''}><i className="bi bi-box-seam" /> Product inventory</Link>
          <Link to="/admin/brands" className={location.pathname === '/admin/brands' ? 'is-active' : ''}><i className="bi bi-tags" /> Brands</Link>
          <Link to="/admin/product-analytics" className={location.pathname === '/admin/product-analytics' ? 'is-active' : ''}><i className="bi bi-graph-up" /> Product analytics</Link>
          <Link to="/admin/orders" className={location.pathname === '/admin/orders' ? 'is-active' : ''}><i className="bi bi-receipt" /> Orders</Link>
          <Link to="/admin/feedback" className={location.pathname === '/admin/feedback' ? 'is-active' : ''}><i className="bi bi-chat-square-text" /> Customer feedback</Link>
          <Link to="/admin/campaigns" className={location.pathname === '/admin/campaigns' ? 'is-active' : ''}><i className="bi bi-megaphone" /> Campaigns</Link>
          <Link to="/admin/reports" className={location.pathname === '/admin/reports' ? 'is-active' : ''}><i className="bi bi-download" /> Data exports</Link>
        </nav>
        <div className="admin-sidebar-bottom">
          <Link to="/"><i className="bi bi-arrow-left" /> Storefront</Link>
          <button type="button" onClick={signOut}><i className="bi bi-box-arrow-right" /> Sign out</button>
        </div>
      </aside>
      <main className="admin-main">
        <header className="admin-topbar"><span>ShopSphere Customer Insights</span><span className="admin-topbar-actions">{logoutError && <span role="alert">{logoutError}</span>}<span className="admin-role-badge"><i className="bi bi-shield-check" /> Owner access</span></span></header>
        <Outlet />
      </main>
    </div>
  )
}

export default AdminLayout
