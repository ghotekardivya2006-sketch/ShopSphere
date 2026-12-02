import { isDemoMode } from '../data/demoMode.js'
import './DemoModeBanner.css'

function DemoModeBanner() {
  if (!isDemoMode) return null

  return (
    <aside className="demo-mode-banner" role="status" aria-label="Demo mode notice">
      <i className="bi bi-info-circle-fill" aria-hidden="true" />
      <span>
        <strong>DEMO MODE</strong>
        {' '}Sample products are bundled with this site. Cart and demo orders are saved only in this browser—not to Railway or MongoDB. No payment is processed.
      </span>
    </aside>
  )
}

export default DemoModeBanner
