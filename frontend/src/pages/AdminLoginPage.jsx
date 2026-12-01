import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { apiRequest } from '../data/apiClient.js'
import './AdminPages.css'

function AdminLoginPage() {
  const location = useLocation()
  const navigate = useNavigate()
  const query = new URLSearchParams(location.search)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState(query.has('denied') ? 'This account is not authorized to access the owner dashboard.' : '')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let active = true
    apiRequest('/api/owner/auth/me')
      .then(() => {
        if (active) navigate('/admin/dashboard', { replace: true })
      })
      .catch((requestError) => {
        if (active && requestError.status !== 401) setError(requestError.message)
      })
    return () => { active = false }
  }, [navigate])

  const submit = async (event) => {
    event.preventDefault()
    setError('')
    setBusy(true)
    try {
      await apiRequest('/api/owner/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      })
      const next = query.get('next')
      navigate(next?.startsWith('/admin/') && next !== '/admin/login' ? next : '/admin/dashboard', { replace: true })
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="admin-login-page">
      <section className="admin-login-card">
        <Link className="admin-brand" to="/"><span>SS</span><strong>ShopSphere<small>OWNER CONSOLE</small></strong></Link>
        <p className="admin-eyebrow">SECURE ADMINISTRATION</p>
        <h1>Owner sign in</h1>
        <p>Sign in with the separately provisioned ShopSphere owner account.</p>
        {error && <p className="admin-alert" role="alert">{error}</p>}
        <form onSubmit={submit}>
          <label>Email address<input type="email" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} maxLength="254" required /></label>
          <label>Password<input type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} maxLength="128" required /></label>
          <button type="submit" disabled={busy}>{busy ? 'Verifying…' : 'Sign in securely'} <i className="bi bi-arrow-right" /></button>
        </form>
        <Link className="admin-back-link" to="/">Return to ShopSphere</Link>
        <small>Owner access is verified independently by the backend. Customer credentials cannot access owner services.</small>
      </section>
    </main>
  )
}

export default AdminLoginPage
