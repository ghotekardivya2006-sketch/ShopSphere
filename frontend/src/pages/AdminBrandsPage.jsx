import { useCallback, useEffect, useState } from 'react'
import { apiRequest } from '../data/apiClient.js'
import './AdminPages.css'

const emptyForm = { name: '', description: '', logoUrl: '', featured: false }

function AdminBrandsPage() {
  const [brands, setBrands] = useState([])
  const [analytics, setAnalytics] = useState({ mostViewed: [], mostPurchased: [], brands: [] })
  const [form, setForm] = useState(emptyForm)
  const [editingId, setEditingId] = useState('')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    try {
      const [brandData, analyticsData] = await Promise.all([
        apiRequest('/api/admin/brands'),
        apiRequest('/api/admin/brands/analytics'),
      ])
      setBrands(brandData.brands)
      setAnalytics(analyticsData)
      setError('')
    } catch (requestError) {
      setError(requestError.message)
    }
  }, [])

  useEffect(() => {
    const timerId = window.setTimeout(() => { load() }, 0)
    return () => window.clearTimeout(timerId)
  }, [load])

  const updateForm = (event) => {
    const { name, value, checked, type } = event.target
    setForm((current) => ({ ...current, [name]: type === 'checkbox' ? checked : value }))
  }

  const reset = () => {
    setForm(emptyForm)
    setEditingId('')
  }

  const edit = (brand) => {
    setEditingId(brand.brandId)
    setForm({
      name: brand.name,
      description: brand.description || '',
      logoUrl: brand.logoUrl || '',
      featured: Boolean(brand.featured),
    })
    setMessage('')
  }

  const submit = async (event) => {
    event.preventDefault()
    setBusy(true)
    setError('')
    setMessage('')
    try {
      const body = JSON.stringify(form)
      await apiRequest(editingId ? `/api/admin/brands/${encodeURIComponent(editingId)}` : '/api/admin/brands', {
        method: editingId ? 'PATCH' : 'POST',
        body,
      })
      setMessage(editingId ? 'Brand information saved.' : 'Brand added to the MongoDB directory.')
      reset()
      await load()
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  const toggleStatus = async (brand) => {
    setError('')
    setMessage('')
    try {
      await apiRequest(`/api/admin/brands/${encodeURIComponent(brand.brandId)}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: brand.status === 'active' ? 'inactive' : 'active' }),
      })
      setMessage(brand.status === 'active' ? 'Brand archived.' : 'Brand reactivated.')
      await load()
    } catch (requestError) {
      setError(requestError.message)
    }
  }

  const removeBrand = async (brand) => {
    if (!window.confirm(`Archive ${brand.name}? Existing products and order snapshots will be preserved.`)) return
    setError('')
    setMessage('')
    try {
      await apiRequest(`/api/admin/brands/${encodeURIComponent(brand.brandId)}`, { method: 'DELETE' })
      setMessage('Brand archived. Its historical product and order records were preserved.')
      await load()
    } catch (requestError) {
      setError(requestError.message)
    }
  }

  const formatMoney = (value) => `₹${Number(value || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`

  return (
    <section className="admin-content">
      <div className="admin-page-heading">
        <div><p className="admin-eyebrow">MONGODB BRAND DIRECTORY</p><h1>Brand management</h1><p>Manage searchable brands, assign new products, and compare actual engagement and collected sales.</p></div>
      </div>
      <div className="admin-kpi-grid">
        <article className="admin-kpi-card"><span>Brands</span><strong>{brands.filter((brand) => brand.status === 'active').length}</strong></article>
        <article className="admin-kpi-card"><span>Active listings</span><strong>{brands.reduce((sum, brand) => sum + brand.products, 0).toLocaleString('en-IN')}</strong></article>
        <article className="admin-kpi-card"><span>Most viewed</span><strong>{analytics.mostViewed[0]?.name || '—'}</strong></article>
        <article className="admin-kpi-card"><span>Most purchased</span><strong>{analytics.mostPurchased[0]?.name || '—'}</strong></article>
      </div>

      <div className="admin-campaign-layout">
        <form className="admin-campaign-form" onSubmit={submit}>
          <h2 className="admin-section-title">{editingId ? 'Edit brand' : 'Add a brand'}</h2>
          <label>Brand name<input name="name" value={form.name} onChange={updateForm} maxLength="100" required /></label>
          <label>Description (optional)<textarea name="description" value={form.description} onChange={updateForm} maxLength="500" rows="3" /></label>
          <label>HTTPS logo URL (optional)<input name="logoUrl" type="url" value={form.logoUrl} onChange={updateForm} maxLength="1000" placeholder="https://…" /></label>
          <small className="admin-footnote">Only add a logo you have permission to use. Without one, ShopSphere displays the brand name as a typographic mark.</small>
          <label className="filter-check-row"><input name="featured" type="checkbox" checked={form.featured} onChange={updateForm} /> Feature on the homepage</label>
          {error && <p className="admin-error" role="alert">{error}</p>}
          {message && <p className="admin-success" role="status">{message}</p>}
          <div className="admin-inline-actions">
            <button type="submit" disabled={busy}>{busy ? 'Saving…' : editingId ? 'Save brand' : 'Add brand'}</button>
            {editingId && <button className="admin-button secondary" type="button" onClick={reset}>Cancel</button>}
          </div>
        </form>

        <section className="admin-panel">
          <div className="admin-activity-heading"><div><h2>Brand catalogue</h2><p>Products can be assigned to these brands from Product inventory.</p></div></div>
          {brands.length
            ? <div className="admin-campaign-list">{brands.map((brand) => (
              <article className="admin-campaign-card" key={brand.brandId}>
                <div className="admin-product-listing">
                  {brand.logoUrl ? <img src={brand.logoUrl} alt="" loading="lazy" /> : <span className="brand-admin-monogram" aria-hidden="true">{brand.name}</span>}
                  <div>
                    <h3>{brand.name} {brand.featured && <span className="admin-tag">Featured</span>}</h3>
                    <p>{brand.products} products · {brand.views} views · {brand.purchases} purchased</p>
                    <p>{brand.description || 'No description provided.'}</p>
                    <span className="admin-tag">{brand.status}</span>
                  </div>
                </div>
                <div className="admin-inline-actions">
                  <button className="admin-button" type="button" onClick={() => edit(brand)}>Edit</button>
                  <button className="admin-button secondary" type="button" onClick={() => toggleStatus(brand)}>{brand.status === 'active' ? 'Deactivate' : 'Reactivate'}</button>
                  {brand.status === 'active' && <button className="admin-button secondary" type="button" onClick={() => removeBrand(brand)}>Delete</button>}
                </div>
              </article>
            ))}</div>
            : <p className="admin-empty">No brands are registered yet.</p>}
        </section>
      </div>

      <section className="admin-panel admin-brand-analytics">
        <div className="admin-activity-heading"><div><h2>Brand sales comparison</h2><p>Collected COD and other settled orders only; demo payments are excluded.</p></div></div>
        <div className="table-responsive">
          <table className="table admin-table align-middle">
            <thead><tr><th>Brand</th><th>Products</th><th>Views</th><th>Units sold</th><th>Collected revenue</th></tr></thead>
            <tbody>{analytics.brands.map((brand) => (
              <tr key={brand.brandId}>
                <th scope="row">{brand.name}</th>
                <td>{brand.products}</td>
                <td>{brand.views}</td>
                <td>{brand.purchases}</td>
                <td>{formatMoney(brand.revenue)}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      </section>
    </section>
  )
}

export default AdminBrandsPage
