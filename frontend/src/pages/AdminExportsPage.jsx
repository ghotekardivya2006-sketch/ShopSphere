import { useState } from 'react'
import { downloadAdminCsv, rangeQuery } from '../data/adminApi.js'
import './AdminPages.css'

const reports = [
  ['customers', 'Customer report', 'Account profile and purchase summaries; excludes credentials and payment details.'],
  ['sales', 'Sales report', 'Verified paid orders only; contains no delivery address, phone, or customer email.'],
  ['products', 'Product performance report', 'Views, clicks, wishlist/cart events, paid units, attributed revenue, and conversion.'],
  ['activity', 'Customer activity report', 'Retained activity events; excludes anonymous session IDs.'],
]

function AdminExportsPage() {
  const [range, setRange] = useState('30d')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [busyReport, setBusyReport] = useState('')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const exportReport = async (report) => {
    setBusyReport(report)
    setError('')
    setMessage('')
    try {
      await downloadAdminCsv(report, rangeQuery(range, from, to))
      setMessage(`${report} CSV downloaded.`)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusyReport('')
    }
  }

  return (
    <section className="admin-content">
      <div className="admin-page-heading"><div><p className="admin-eyebrow">BUSINESS REPORTS</p><h1>Data exports</h1><p>Every export is protected by backend admin authorization and contains only report-relevant fields.</p></div></div>
      <div className="admin-filter-bar">
        <label>Date range<select value={range} onChange={(event) => setRange(event.target.value)}><option value="today">Today</option><option value="7d">Last 7 days</option><option value="30d">Last 30 days</option><option value="90d">Last 90 days</option><option value="custom">Custom range</option></select></label>
        {range === 'custom' && <><label>From<input type="date" value={from} onChange={(event) => setFrom(event.target.value)} /></label><label>To<input type="date" value={to} onChange={(event) => setTo(event.target.value)} /></label></>}
      </div>
      {error && <p className="admin-error" role="alert">{error}</p>}
      {message && <p className="admin-success" role="status">{message}</p>}
      <div className="admin-export-grid">
        {reports.map(([report, title, description]) => <article className="admin-campaign-card" key={report}>
          <h2>{title}</h2><p>{description}</p>
          <button className="admin-button" type="button" disabled={Boolean(busyReport) || (range === 'custom' && (!from || !to))} onClick={() => exportReport(report)}>
            <i className="bi bi-file-earmark-arrow-down" /> {busyReport === report ? 'Preparing…' : 'Download CSV'}
          </button>
        </article>)}
      </div>
      <p className="admin-footnote">Exports are generated from live database records, not sample statistics. CSV cells are escaped to reduce spreadsheet formula injection risk.</p>
    </section>
  )
}

export default AdminExportsPage
