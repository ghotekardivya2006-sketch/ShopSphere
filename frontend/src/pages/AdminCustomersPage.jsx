import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { apiRequest } from '../data/apiClient.js'
import { categories } from '../data/storeData.js'
import './AdminPages.css'

const currency = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 })

function formatDate(value) {
  return value ? new Date(value).toLocaleDateString() : '—'
}

function AdminCustomersPage() {
  const [filters, setFilters] = useState({ search: '', category: '', segment: '', from: '', to: '' })
  const [applied, setApplied] = useState(filters)
  const [page, setPage] = useState(1)
  const [requestState, setRequestState] = useState({ key: '', data: null, error: '' })
  const params = new URLSearchParams({ page: String(page), pageSize: '25' })
  if (applied.search) params.set('search', applied.search)
  if (applied.category) params.set('category', applied.category)
  if (applied.segment) params.set('segment', applied.segment)
  if (applied.from && applied.to) {
    params.set('from', applied.from)
    params.set('to', applied.to)
  }
  const query = params.toString()

  useEffect(() => {
    let active = true
    apiRequest(`/api/admin/customers?${query}`)
      .then((result) => { if (active) setRequestState({ key: query, data: result, error: '' }) })
      .catch((requestError) => { if (active) setRequestState({ key: query, data: null, error: requestError.message }) })
    return () => { active = false }
  }, [query])

  const isCurrentResponse = requestState.key === query
  const data = isCurrentResponse ? requestState.data : null
  const error = isCurrentResponse ? requestState.error : ''
  const loading = !isCurrentResponse

  const change = (event) => setFilters((current) => ({ ...current, [event.target.name]: event.target.value }))
  const submit = (event) => {
    event.preventDefault()
    setPage(1)
    setApplied(filters)
  }

  return (
    <section className="admin-content">
      <div className="admin-page-heading"><div><p className="admin-eyebrow">CUSTOMER MANAGEMENT</p><h1>Customers</h1><p>Customer summaries combine verified paid orders with consented account-linked activity only.</p></div></div>
      <form className="admin-filter-bar" onSubmit={submit}>
        <label>Search name or email<input name="search" value={filters.search} onChange={change} maxLength="100" placeholder="Search customers" /></label>
        <label>Favourite category<select name="category" value={filters.category} onChange={change}><option value="">All categories</option>{categories.map((category) => <option key={category.name}>{category.name}</option>)}</select></label>
        <label>Customer segment<select name="segment" value={filters.segment} onChange={change}><option value="">All segments</option>{data?.segments.map((segment) => <option key={segment.key} value={segment.key}>{segment.label}</option>)}</select></label>
        <label>Registered from<input type="date" name="from" value={filters.from} onChange={change} /></label>
        <label>Registered to<input type="date" name="to" value={filters.to} onChange={change} /></label>
        <button type="submit"><i className="bi bi-search" /> Apply filters</button>
      </form>
      {filters.from !== filters.to && Boolean(filters.from || filters.to) && <p className="admin-footnote">Both registration dates are required for date filtering.</p>}
      {error && <p className="admin-error" role="alert">{error}</p>}
      {loading && <p className="admin-loading" role="status">Loading customer records…</p>}
      {!loading && !error && data && <>
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead><tr><th>Customer</th><th>Registered</th><th>Views</th><th>Likes</th><th>Wishlist additions</th><th>Cart additions</th><th>Purchases</th><th>Total spend</th><th>Favourite categories</th><th>Favourite brands</th><th>Segment</th><th>Last active</th></tr></thead>
            <tbody>
              {data.customers.map((customer) => <tr key={customer.id}>
                <td><Link to={`/admin/customers/${customer.id}`}>{customer.name || '(no name)'}</Link><br /><small>{customer.email}</small><br /><small>ID: {customer.id}</small></td>
                <td>{formatDate(customer.registrationDate)}</td>
                <td>{customer.productViews}</td>
                <td>{customer.productLikes}</td>
                <td>{customer.wishlistAdditions}</td>
                <td>{customer.cartAdditions}</td>
                <td>{customer.totalPurchases}</td>
                <td>{currency.format(customer.totalSpend)}</td>
                <td>{customer.favouriteCategories.join(', ') || '—'}</td>
                <td>{customer.favouriteBrands.join(', ') || '—'}</td>
                <td>{customer.segments.length ? customer.segments.map((key) => <span className="admin-tag" key={key}>{data.segments.find((segment) => segment.key === key)?.label || key}</span>) : '—'}</td>
                <td>{formatDate(customer.lastActiveAt)}</td>
              </tr>)}
            </tbody>
          </table>
          {data.customers.length === 0 && <p className="admin-empty">No customers match these filters.</p>}
          <div className="admin-pagination"><span>{data.total.toLocaleString('en-IN')} customer(s) · Page {data.page}</span><div><button type="button" disabled={page <= 1} onClick={() => setPage((current) => current - 1)}>Previous</button> <button type="button" disabled={page * data.pageSize >= data.total} onClick={() => setPage((current) => current + 1)}>Next</button></div></div>
        </div>
      </>}
    </section>
  )
}

export default AdminCustomersPage
