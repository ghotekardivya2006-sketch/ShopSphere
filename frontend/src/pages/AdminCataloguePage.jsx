import { useCallback, useEffect, useState } from 'react'
import { useStore } from '../context/useStore.js'
import { apiRequest } from '../data/apiClient.js'
import './AdminPages.css'

const blankForm = {
  productId: '',
  name: '',
  brand: '',
  category: '',
  description: '',
  images: '',
  originalPrice: '',
  sellingPrice: '',
  stock: '0',
  sizes: '',
  colours: '',
  tags: '',
  specifications: '{}',
}

function splitList(value) {
  return value.split(',').map((item) => item.trim()).filter(Boolean)
}

function AdminCataloguePage() {
  const { categories, brands } = useStore()
  const [brandOptions, setBrandOptions] = useState(brands)
  const [products, setProducts] = useState([])
  const [summary, setSummary] = useState({ total: 0, lowStock: [], byCategory: [], byBrand: [], brandCount: 0, discountedProducts: 0 })
  const [form, setForm] = useState(blankForm)
  const [editingId, setEditingId] = useState('')
  const [search, setSearch] = useState('')
  const [appliedSearch, setAppliedSearch] = useState('')
  const [page, setPage] = useState(1)
  const [pages, setPages] = useState(1)
  const [loadedKey, setLoadedKey] = useState('')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const query = new URLSearchParams({ page: String(page), pageSize: '12', status: 'all' })
  if (appliedSearch) query.set('search', appliedSearch)
  const key = query.toString()

  const load = useCallback(async () => {
    try {
      const [catalogueData, summaryData] = await Promise.all([
        apiRequest(`/api/admin/catalogue?${key}`),
        apiRequest('/api/admin/catalogue/summary'),
      ])
      setProducts(catalogueData.products)
      setPages(catalogueData.pages || 1)
      setSummary(summaryData)
      setError('')
      setLoadedKey(key)
    } catch (requestError) {
      setError(requestError.message)
      setLoadedKey(key)
    }
  }, [key])

  useEffect(() => {
    const timerId = window.setTimeout(() => { load() }, 0)
    return () => window.clearTimeout(timerId)
  }, [load])

  useEffect(() => {
    let active = true
    apiRequest('/api/products/brands')
      .then(({ brands: currentBrands }) => { if (active) setBrandOptions(currentBrands) })
      .catch((requestError) => { if (active) setError(requestError.message) })
    return () => { active = false }
  }, [])

  const editProduct = (product) => {
    setEditingId(product.productId)
    setForm({
      productId: product.productId,
      name: product.name,
      brand: product.brand,
      category: product.category,
      description: product.description,
      images: product.images.join(', '),
      originalPrice: String(product.originalPrice),
      sellingPrice: String(product.sellingPrice),
      stock: String(product.stock),
      sizes: product.sizes.join(', '),
      colours: product.colours.join(', '),
      tags: product.tags.join(', '),
      specifications: JSON.stringify(product.specifications || {}, null, 2),
    })
    setMessage('')
  }

  const resetForm = () => {
    setForm(blankForm)
    setEditingId('')
  }

  const submit = async (event) => {
    event.preventDefault()
    setBusy(true)
    setError('')
    setMessage('')
    try {
      let specifications
      try {
        specifications = JSON.parse(form.specifications || '{}')
      } catch {
        throw new Error('Product specifications must be valid JSON.')
      }
      const body = {
        ...(editingId ? {} : { productId: form.productId.trim().toLowerCase() }),
        name: form.name,
        brand: form.brand,
        category: form.category,
        description: form.description,
        images: splitList(form.images),
        originalPrice: Number(form.originalPrice),
        sellingPrice: Number(form.sellingPrice),
        stock: Number(form.stock),
        sizes: splitList(form.sizes),
        colours: splitList(form.colours),
        tags: splitList(form.tags),
        specifications,
      }
      const endpoint = editingId
        ? `/api/admin/catalogue/${encodeURIComponent(editingId)}`
        : '/api/admin/catalogue'
      await apiRequest(endpoint, { method: editingId ? 'PATCH' : 'POST', body: JSON.stringify(body) })
      setMessage(editingId ? 'Product changes saved to MongoDB.' : 'Product added to the MongoDB catalogue.')
      resetForm()
      await load()
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  const deactivate = async (product) => {
    if (!window.confirm(`Deactivate ${product.name}? It will remain attached to historical orders.`)) return
    setError('')
    setMessage('')
    try {
      await apiRequest(`/api/admin/catalogue/${encodeURIComponent(product.productId)}`, { method: 'DELETE' })
      setMessage('Product deactivated; historical order records were preserved.')
      await load()
    } catch (requestError) {
      setError(requestError.message)
    }
  }

  const toggleStatus = async (product) => {
    setError('')
    try {
      await apiRequest(`/api/admin/catalogue/${encodeURIComponent(product.productId)}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: product.status === 'active' ? 'inactive' : 'active' }),
      })
      await load()
    } catch (requestError) {
      setError(requestError.message)
    }
  }

  const updateForm = (event) => setForm((current) => ({ ...current, [event.target.name]: event.target.value }))

  return (
    <section className="admin-content">
      <div className="admin-page-heading">
        <div><p className="admin-eyebrow">MONGODB CATALOGUE</p><h1>Product inventory</h1><p>Add, update, price, stock, activate or deactivate catalogue listings. Product deactivation preserves order snapshots.</p></div>
      </div>
      <div className="admin-kpi-grid">
        <article className="admin-kpi-card"><span>Active products</span><strong>{summary.total.toLocaleString('en-IN')}</strong></article>
        <article className="admin-kpi-card"><span>Low stock (≤ 5)</span><strong>{summary.lowStock.length.toLocaleString('en-IN')}</strong></article>
        <article className="admin-kpi-card"><span>Categories</span><strong>{summary.byCategory.length.toLocaleString('en-IN')}</strong></article>
        <article className="admin-kpi-card"><span>Brands</span><strong>{summary.brandCount.toLocaleString('en-IN')}</strong></article>
        <article className="admin-kpi-card"><span>Discounted listings</span><strong>{summary.discountedProducts.toLocaleString('en-IN')}</strong></article>
      </div>
      <div className="admin-detail-grid">
        <section className="admin-panel">
          <div className="admin-activity-heading"><div><h2>Products by category</h2><p>Live counts from active MongoDB product records.</p></div></div>
          <div className="admin-rank-list">{summary.byCategory.map((row) => <p key={row._id}><span>{row._id}</span><strong>{row.count}</strong></p>)}</div>
        </section>
        <section className="admin-panel">
          <div className="admin-activity-heading"><div><h2>Low stock</h2><p>Review and update inventory before it runs out.</p></div></div>
          {summary.lowStock.length
            ? <ul>{summary.lowStock.slice(0, 8).map((product) => <li key={product.productId}>{product.name} · {product.stock} left</li>)}</ul>
            : <p className="admin-empty">No products currently at or below 5 units.</p>}
        </section>
        <section className="admin-panel">
          <div className="admin-activity-heading"><div><h2>Top brands</h2><p>Active listings by saved brand.</p></div></div>
          <div className="admin-rank-list">{summary.byBrand.map((row) => <p key={row._id}><span>{row._id}</span><strong>{row.count}</strong></p>)}</div>
        </section>
      </div>

      <div className="admin-campaign-layout">
        <form className="admin-campaign-form" onSubmit={submit}>
          <h2 className="admin-section-title">{editingId ? 'Edit product' : 'Add product'}</h2>
          {!editingId && <label>Product ID (lowercase slug)<input name="productId" value={form.productId} onChange={updateForm} pattern="[a-z0-9][a-z0-9-]{1,99}" minLength="2" maxLength="100" required /></label>}
          <label>Product name<input name="name" value={form.name} onChange={updateForm} maxLength="180" required /></label>
          <label>Brand
            <select name="brand" value={form.brand} onChange={updateForm} required>
              <option value="">Select an active brand</option>
              {brandOptions.map((brand) => <option key={brand} value={brand}>{brand}</option>)}
            </select>
            {!brandOptions.length && <small className="admin-footnote">Add a brand first from the Brands page.</small>}
          </label>
          <label>Category<input name="category" list="catalogue-categories" value={form.category} onChange={updateForm} maxLength="100" required /><datalist id="catalogue-categories">{categories.map((category) => <option key={category.name} value={category.name} />)}</datalist></label>
          <label>Description<textarea name="description" value={form.description} onChange={updateForm} maxLength="2000" rows="4" required /></label>
          <label>HTTPS image URLs (comma separated)<textarea name="images" value={form.images} onChange={updateForm} required placeholder="https://…" /></label>
          <div className="admin-inline-fields">
            <label>Original price (₹)<input name="originalPrice" type="number" min="0" step="1" value={form.originalPrice} onChange={updateForm} required /></label>
            <label>Selling price (₹)<input name="sellingPrice" type="number" min="0" step="1" value={form.sellingPrice} onChange={updateForm} required /></label>
            <label>Stock<input name="stock" type="number" min="0" step="1" value={form.stock} onChange={updateForm} required /></label>
          </div>
          <label>Sizes (comma separated)<input name="sizes" value={form.sizes} onChange={updateForm} /></label>
          <label>Colours (comma separated)<input name="colours" value={form.colours} onChange={updateForm} /></label>
          <label>Search tags (comma separated)<input name="tags" value={form.tags} onChange={updateForm} /></label>
          <label>Specifications (JSON object)<textarea name="specifications" value={form.specifications} onChange={updateForm} rows="5" /></label>
          <p className="admin-footnote">Only enter an original/list price when you can substantiate it. The displayed discount is calculated from these saved amounts. Sample listings are not verified stock or supplier offers.</p>
          {error && <p className="admin-error" role="alert">{error}</p>}
          {message && <p className="admin-success" role="status">{message}</p>}
          <div className="admin-inline-actions"><button type="submit" disabled={busy}>{busy ? 'Saving…' : editingId ? 'Save changes' : 'Add product'}</button>{editingId && <button className="admin-button secondary" type="button" onClick={resetForm}>Cancel edit</button>}</div>
        </form>

        <section className="admin-panel">
          <div className="admin-activity-heading"><div><h2>Catalogue products</h2><p>{summary.total.toLocaleString('en-IN')} active listings</p></div></div>
          <form className="admin-filter-bar" onSubmit={(event) => { event.preventDefault(); setPage(1); setAppliedSearch(search) }}>
            <label>Search name, brand, category or ID<input value={search} maxLength="100" onChange={(event) => setSearch(event.target.value)} /></label>
            <button type="submit"><i className="bi bi-search" /> Search</button>
          </form>
          {error && <p className="admin-error" role="alert">{error}</p>}
          {loadedKey !== key && <p role="status">Loading product inventory…</p>}
          {loadedKey === key && products.length === 0 && <p className="admin-empty">No products match this search.</p>}
          <div className="admin-campaign-list">
            {products.map((product) => <article className="admin-campaign-card" key={product.productId}>
              <div className="admin-product-listing">
                <img src={product.images[0]} alt="" loading="lazy" />
                <div><h3>{product.name}</h3><p>{product.brand} · {product.category} · ID {product.productId}</p><p>₹{product.sellingPrice.toLocaleString('en-IN')} {product.discountPercent > 0 ? `· ${product.discountPercent}% off` : ''} · Stock: {product.stock}</p><span className="admin-tag">{product.status}</span>{product.sampleListing && <span className="admin-tag">Sample listing</span>}</div>
              </div>
              <div className="admin-inline-actions">
                <button className="admin-button" type="button" onClick={() => editProduct(product)}>Edit</button>
                {product.status === 'active'
                  ? <button className="admin-button secondary" type="button" onClick={() => deactivate(product)}>Deactivate</button>
                  : <button className="admin-button secondary" type="button" onClick={() => toggleStatus(product)}>Reactivate</button>}
              </div>
            </article>)}
          </div>
          <div className="admin-pagination"><span>Page {page} of {pages}</span><div><button type="button" disabled={page <= 1} onClick={() => setPage((current) => current - 1)}>Previous</button> <button type="button" disabled={page >= pages} onClick={() => setPage((current) => current + 1)}>Next</button></div></div>
        </section>
      </div>
    </section>
  )
}

export default AdminCataloguePage
