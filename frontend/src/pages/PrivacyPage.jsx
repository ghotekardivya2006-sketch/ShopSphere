import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useStore } from '../context/useStore.js'
import { apiRequest } from '../data/apiClient.js'
import { isDemoMode } from '../data/demoMode.js'
import './CommercePages.css'
import './PrivacyPage.css'

function PrivacyPage() {
  const { analyticsConsent, updateAnalyticsConsent, clearLocalActivityHistory } = useStore()
  const [accountConsent, setAccountConsent] = useState(false)
  const [authenticated, setAuthenticated] = useState(false)
  const [loadingAccount, setLoadingAccount] = useState(true)
  const [savingAccount, setSavingAccount] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  useEffect(() => {
    if (isDemoMode) return undefined
    let active = true
    apiRequest('/api/auth/me')
      .then(() => apiRequest('/api/privacy/consent'))
      .then((data) => {
        if (!active) return
        setAuthenticated(true)
        setAccountConsent(data.analyticsConsent)
      })
      .catch((requestError) => {
        if (active && requestError.status !== 401) setError(requestError.message)
      })
      .finally(() => {
        if (active) setLoadingAccount(false)
      })
    return () => { active = false }
  }, [])

  const updateAccountConsent = async (consented) => {
    if (isDemoMode) return
    setSavingAccount(true)
    setError('')
    setMessage('')
    try {
      const data = await apiRequest('/api/privacy/consent', {
        method: 'PUT',
        body: JSON.stringify({ analyticsConsent: consented }),
      })
      setAccountConsent(data.analyticsConsent)
      setAuthenticated(true)
      setMessage(consented
        ? 'Future activity can be associated with your account while browser analytics consent is enabled.'
        : 'Future activity will no longer be associated with your account.')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setSavingAccount(false)
    }
  }

  return (
    <section className="commerce-page-section">
      <div className="container">
        <div className="commerce-page-heading">
          <div>
            <p className="commerce-eyebrow">YOUR PRIVACY CONTROLS</p>
            <h1>Privacy and activity settings</h1>
            <p>Activity analytics are optional. Shopping, checkout, and account features do not depend on opting in.</p>
          </div>
        </div>
        {isDemoMode && <p className="intelligence-sample-banner">Demo Mode: browsing activity remains in this browser. It is not sent to ShopSphere or MongoDB.</p>}
        <div className="account-form-card privacy-settings-card">
          <h2>Browser analytics</h2>
          <p>{isDemoMode ? 'In Demo Mode, this setting is stored locally only. No browsing activity is sent to ShopSphere.' : 'When enabled, this browser sends page visits, product views and clicks, likes, searches, category views, wishlist/cart actions, checkout starts, and cart abandonment to ShopSphere. Verified purchases are recorded server-side after payment confirmation. Anonymous activity uses a random browser ID and is never retroactively linked to an account.'}</p>
          <label className="privacy-setting-row">
            <span><strong>Allow activity analytics on this browser</strong><small>Turning this off stops future browser events and rotates the anonymous session ID.</small></span>
            <input type="checkbox" checked={analyticsConsent} onChange={async (event) => {
              const consented = event.target.checked
              const saved = await updateAnalyticsConsent(consented)
              if (saved) setMessage(consented ? 'Browser analytics enabled.' : 'Browser analytics disabled.')
            }} />
          </label>
          {!isDemoMode && <h2>Account-linked analytics</h2>}
          {!loadingAccount && !authenticated && (
            <p>Sign in to manage whether future activity is associated with your customer account. This is a separate choice from anonymous browser analytics.</p>
          )}
          {authenticated && (
            <label className="privacy-setting-row">
              <span><strong>Associate future activity with my account</strong><small>Requires browser analytics to be enabled as well. Consented account events include your name and email for owner reporting. Past anonymous events remain anonymous.</small></span>
              <input type="checkbox" checked={accountConsent} disabled={savingAccount} onChange={(event) => updateAccountConsent(event.target.checked)} />
            </label>
          )}
          {error && <p className="form-feedback is-error" role="alert">{error}</p>}
          {message && <p className="form-feedback is-success" role="status">{message}</p>}
          <div className="privacy-settings-actions">
            <button type="button" className="account-signout-button" onClick={() => {
              clearLocalActivityHistory()
              setMessage('Local browsing history and category preferences were cleared.')
            }}>Clear local browsing history</button>
            <Link to="/products">Continue shopping</Link>
          </div>
          {!isDemoMode && <p className="intelligence-note">Account-linked event records include your name and email and are retained for up to 180 days, then expire automatically. Order and payment records are retained separately for transaction and legal requirements. ShopSphere never records card numbers, CVV, passwords, or authentication tokens in analytics.</p>}
        </div>
      </div>
    </section>
  )
}

export default PrivacyPage
