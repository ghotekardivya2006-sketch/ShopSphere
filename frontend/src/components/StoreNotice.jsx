import { useStore } from '../context/useStore.js'
import './StoreNotice.css'

function StoreNotice() {
  const { notice, dismissNotice } = useStore()
  if (!notice) return null

  return (
    <div className={`store-notice store-notice--${notice.type}`} role="status" aria-live="polite">
      <i className={`bi ${notice.type === 'error' ? 'bi-exclamation-circle-fill' : 'bi-check-circle-fill'}`} aria-hidden="true" />
      <span>{notice.message}</span>
      <button type="button" aria-label="Dismiss notification" onClick={dismissNotice}>
        <i className="bi bi-x-lg" aria-hidden="true" />
      </button>
    </div>
  )
}

export default StoreNotice
