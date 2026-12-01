import { useEffect, useState } from 'react'
import { useStore } from '../context/useStore.js'
import { apiRequest } from '../data/apiClient.js'
import './AdminPages.css'

function AdminFeedbackPage() {
  const { products } = useStore()
  const [catalogueProducts, setCatalogueProducts] = useState(products)
  const [catalogueError, setCatalogueError] = useState('')
  const productsById = new Map(catalogueProducts.map((product) => [product.id, product]))
  const [productId, setProductId] = useState('')
  const [rating, setRating] = useState('')
  const [requestState, setRequestState] = useState({ key: '', feedback: [], error: '' })
  const params = new URLSearchParams()
  if (productId) params.set('productId', productId)
  if (rating) params.set('rating', rating)
  const query = params.toString()

  useEffect(() => {
    let active = true
    apiRequest('/api/products?page=1&pageSize=48')
      .then(async (firstPage) => {
        const remainingPages = await Promise.all(
          Array.from({ length: Math.max(0, firstPage.pages - 1) }, (_value, index) => (
            apiRequest(`/api/products?page=${index + 2}&pageSize=48`)
          )),
        )
        if (active) setCatalogueProducts([...(firstPage.products || []), ...remainingPages.flatMap((pageData) => pageData.products || [])])
      })
      .catch((requestError) => { if (active) setCatalogueError(requestError.message) })
    return () => { active = false }
  }, [])

  useEffect(() => {
    let active = true
    apiRequest(`/api/admin/feedback${query ? `?${query}` : ''}`)
      .then((result) => {
        if (active) setRequestState({ key: query, feedback: result.feedback, error: '' })
      })
      .catch((error) => {
        if (active) setRequestState({ key: query, feedback: [], error: error.message })
      })
    return () => { active = false }
  }, [query])

  const current = requestState.key === query
  const feedback = current ? requestState.feedback : []
  const error = current ? requestState.error : ''

  return (
    <section className="admin-content">
      <div className="admin-page-heading">
        <div><p className="admin-eyebrow">CUSTOMER VOICE</p><h1>Product reviews & feedback</h1><p>Verified-purchase reviews submitted by ShopSphere customers. No sample feedback is included.</p></div>
      </div>
      {catalogueError && <p className="admin-error" role="alert">Product filters could not be loaded: {catalogueError}</p>}
      <div className="admin-filter-bar">
        <label>Product
          <select value={productId} onChange={(event) => setProductId(event.target.value)}>
            <option value="">All products</option>
            {catalogueProducts.map((product) => <option value={product.id} key={product.id}>{product.name}</option>)}
          </select>
        </label>
        <label>Rating
          <select value={rating} onChange={(event) => setRating(event.target.value)}>
            <option value="">All ratings</option>
            {[5, 4, 3, 2, 1].map((value) => <option value={value} key={value}>{value} star{value === 1 ? '' : 's'}</option>)}
          </select>
        </label>
      </div>
      {error && <p className="admin-error" role="alert">{error}</p>}
      {!current && <p className="admin-loading" role="status">Loading customer feedback…</p>}
      {current && !error && (feedback.length === 0
        ? <p className="admin-empty">No verified customer reviews match these filters.</p>
        : <div className="admin-table-wrap">
          <table className="admin-table">
            <thead><tr><th>Date</th><th>Product</th><th>Customer</th><th>Rating</th><th>Review</th></tr></thead>
            <tbody>{feedback.map((review) => (
              <tr key={review._id}>
                <td>{new Date(review.createdAt).toLocaleString()}</td>
                <td>{productsById.get(review.productId)?.name || review.productId}</td>
                <td>{review.customerName}</td>
                <td>{review.rating}/5</td>
                <td><strong>{review.title}</strong><br />{review.comment}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>)}
    </section>
  )
}

export default AdminFeedbackPage
