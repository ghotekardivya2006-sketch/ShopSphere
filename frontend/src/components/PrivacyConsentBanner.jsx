import { Link, useLocation } from 'react-router-dom'
import { useStore } from '../context/useStore.js'
import { hasAnalyticsPreference } from '../data/activityTracking.js'
import { isDemoMode } from '../data/demoMode.js'
import './PrivacyConsentBanner.css'

function PrivacyConsentBanner() {
  const { pathname } = useLocation()
  const { analyticsConsent, updateAnalyticsConsent } = useStore()
  const hasPreference = hasAnalyticsPreference()

  if (pathname.startsWith('/admin') || pathname === '/privacy' || hasPreference || analyticsConsent) return null

  return (
    <aside className="privacy-consent-banner" aria-label="Optional activity analytics">
      <div>
        <strong>{isDemoMode ? 'Local activity preference' : 'Optional shopping analytics'}</strong>
        <p>{isDemoMode ? 'This setting is saved in this browser only. Demo Mode does not send browsing or shopping activity to ShopSphere.' : 'With your permission, ShopSphere records product and shopping interactions to improve product and sales insights. Guest activity stays under an anonymous browser ID. You can change this anytime.'}</p>
        <Link to="/privacy">Privacy details and account-linked controls</Link>
      </div>
      <div className="privacy-consent-actions">
        <button type="button" className="privacy-consent-accept" onClick={() => updateAnalyticsConsent(true)}>Allow on this browser</button>
        <button type="button" onClick={() => updateAnalyticsConsent(false)}>Not now</button>
      </div>
    </aside>
  )
}

export default PrivacyConsentBanner
