import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import ProductCard from '../components/ProductCard.jsx'
import { useStore } from '../context/useStore.js'
import { apiRequest } from '../data/apiClient.js'
import { isDemoMode } from '../data/demoMode.js'
import { formatRupees } from '../data/storePricing.js'
import './CommercePages.css'

function ProductDetailsPage() {
  const { productId } = useParams()
  const { products, addToCart, toggleWishlist, wishlist, recordProductView } = useStore()
  const [productState, setProductState] = useState({ id: '', product: null, error: '' })
  const product = isDemoMode
    ? products.find((item) => item.id === productId) || null
    : productState.id === productId ? productState.product : null
  const productLoading = !isDemoMode && productState.id !== productId
  const productError = isDemoMode
    ? product ? '' : 'This sample product is not available in the local demo catalogue.'
    : productState.id === productId ? productState.error : ''
  const [reviews, setReviews] = useState([])
  const [brandSuggestions, setBrandSuggestions] = useState({ id: '', sameBrand: [], alternatives: [], affordable: [], error: '' })
  const [reviewSummary, setReviewSummary] = useState({ count: 0, averageRating: null })
  const [reviewDraft, setReviewDraft] = useState({ rating: 5, title: '', comment: '' })
  const [reviewMessage, setReviewMessage] = useState(isDemoMode ? 'Customer reviews are not connected in this local demo.' : '')
  const [reviewBusy, setReviewBusy] = useState(false)
  const recordProductViewRef = useRef(recordProductView)

  useEffect(() => {
    recordProductViewRef.current = recordProductView
  }, [recordProductView])

  useEffect(() => {
    let active = true
    if (isDemoMode) {
      if (product) recordProductViewRef.current(productId)
      return () => { active = false }
    }

    apiRequest(`/api/products/${encodeURIComponent(productId)}`)
      .then(({ product: result }) => {
        if (!active) return
        setProductState({ id: productId, product: result, error: '' })
        recordProductViewRef.current(productId)
      })
      .catch((error) => {
        if (active) setProductState({ id: productId, product: null, error: error.message })
      })
    return () => { active = false }
  }, [product, productId, products])

  const localBrandSuggestions = useMemo(() => {
    if (!isDemoMode || !product) return null
    const categoryProducts = products.filter((item) => item.category === product.category && item.id !== product.id)
    const sameBrand = categoryProducts.filter((item) => item.brandId === product.brandId)
    const alternatives = categoryProducts.filter((item) => item.brandId !== product.brandId)
    const affordable = alternatives.filter((item) => item.priceInRupees <= product.priceInRupees)
    return {
      id: product.id,
      sameBrand: sameBrand.sort((first, second) => second.rating - first.rating).slice(0, 3),
      alternatives: alternatives.slice(0, 3),
      affordable: affordable.sort((first, second) => first.priceInRupees - second.priceInRupees).slice(0, 3),
      error: '',
    }
  }, [product, products])

  useEffect(() => {
    if (!product) return undefined
    let active = true
    if (isDemoMode) return undefined

    const brandQuery = new URLSearchParams({ brandId: product.brandId, sort: 'rating', pageSize: '48' })
    const categoryQuery = new URLSearchParams({ category: product.category, sort: 'rating', pageSize: '48' })
    const affordableQuery = new URLSearchParams({
      category: product.category,
      maxPrice: String(product.priceInRupees),
      sort: 'price-asc',
      pageSize: '48',
    })
    Promise.all([
      apiRequest(`/api/products?${brandQuery}`),
      apiRequest(`/api/products?${categoryQuery}`),
      apiRequest(`/api/products?${affordableQuery}`),
    ]).then(([brandData, categoryData, affordableData]) => {
      if (!active) return
      const otherBrands = categoryData.products
        .filter((item) => item.id !== product.id && item.brandId !== product.brandId)
      const lowerPriced = affordableData.products
        .filter((item) => item.id !== product.id && item.brandId !== product.brandId)
      setBrandSuggestions({
        id: product.id,
        sameBrand: brandData.products.filter((item) => item.id !== product.id).slice(0, 3),
        alternatives: otherBrands.slice(0, 3),
        affordable: lowerPriced.slice(0, 3),
        error: '',
      })
    }).catch((error) => {
      if (active) setBrandSuggestions({ id: product.id, sameBrand: [], alternatives: [], affordable: [], error: error.message })
    })
    return () => { active = false }
  }, [product, products])

  useEffect(() => {
    if (isDemoMode) return undefined
    let active = true
    apiRequest(`/api/reviews/product/${encodeURIComponent(productId)}`)
      .then((result) => {
        if (active) {
          setReviews(result.reviews)
          setReviewSummary({ count: result.count, averageRating: result.averageRating })
        }
      })
      .catch((error) => {
        if (active) setReviewMessage(`Customer reviews could not be loaded: ${error.message}`)
      })
    return () => { active = false }
  }, [productId])

  if (productLoading) return <section className="commerce-page-section"><div className="container"><p role="status">Loading product details…</p></div></section>
  if (!product) return productError ? <section className="commerce-page-section"><div className="container"><p role="alert">{productError}</p><Link to="/products">Browse products</Link></div></section> : <Navigate to="/products" replace />

  const isWishlisted = wishlist.includes(product.id)
  const priceOff = product.originalPriceInRupees - product.priceInRupees
  const suggestions = isDemoMode ? localBrandSuggestions : brandSuggestions
  const recommendations = suggestions?.id === product.id ? suggestions : { sameBrand: [], alternatives: [], affordable: [], error: '' }
  const recommendationGroups = [
    { id: 'brand', title: `Best-rated & more from ${product.brandName || product.brand}`, eyebrow: 'MORE FROM THIS BRAND', items: recommendations.sameBrand },
    { id: 'similar', title: 'Similar finds from other brands', eyebrow: 'SIMILAR PRODUCTS', items: recommendations.alternatives },
    { id: 'affordable', title: 'More affordable alternatives', eyebrow: 'BETTER ON YOUR BUDGET', items: recommendations.affordable },
  ]
  const renderRecommendationCards = (items) => items.map((related) => (
    <ProductCard
      key={related.id}
      product={related}
      isWishlisted={wishlist.includes(related.id)}
      onToggleWishlist={toggleWishlist}
      onAddToCart={addToCart}
      showBrand
      currency="INR"
      price={related.priceInRupees}
      originalPrice={related.originalPriceInRupees}
      addButtonLabel="Add to cart"
    />
  ))
  const submitReview = async (event) => {
    event.preventDefault()
    setReviewMessage('')
    setReviewBusy(true)
    try {
      const { review } = await apiRequest('/api/reviews', {
        method: 'POST',
        body: JSON.stringify({ productId, ...reviewDraft }),
      })
      const existingReview = reviews.some((item) => item.id === review.id)
      setReviews((current) => [review, ...current.filter((item) => item.id !== review.id)])
      setReviewSummary((current) => ({
        count: existingReview ? current.count : current.count + 1,
        averageRating: null,
      }))
      setReviewDraft({ rating: 5, title: '', comment: '' })
      setReviewMessage('Your verified-purchase review was saved.')
      apiRequest(`/api/reviews/product/${encodeURIComponent(productId)}`)
        .then((result) => {
          setReviews(result.reviews)
          setReviewSummary({ count: result.count, averageRating: result.averageRating })
        })
        .catch((error) => console.error('ShopSphere saved the review but could not refresh its summary.', error))
    } catch (error) {
      setReviewMessage(error.message)
    } finally {
      setReviewBusy(false)
    }
  }

  return (
    <>
      <section className="commerce-page-section product-detail-section">
        <div className="container">
          <div className="listing-breadcrumb product-detail-breadcrumb">
            <Link to="/">Home</Link>
            <i className="bi bi-chevron-right" aria-hidden="true" />
            <Link to="/products">Shop</Link>
            <i className="bi bi-chevron-right" aria-hidden="true" />
            <span>{product.name}</span>
          </div>
          <div className="product-detail-layout">
            <div className="product-detail-image">
              <img src={product.image} alt={product.name} />
              <span className="product-detail-discount">{product.discount}% OFF</span>
              <span className="product-detail-image-label">{product.discount >= 40 ? 'Best Offer' : product.discount >= 30 ? 'Special Deal' : product.label}</span>
            </div>
            <div className="product-detail-copy">
              <p className="commerce-eyebrow">
                {product.category} · <Link to={`/products?brand=${encodeURIComponent(product.brandName || product.brand)}`}>{product.brandName || product.brand}</Link>
              </p>
              <h1>{product.name}</h1>
              <div className="detail-rating">{product.reviews > 0 && <i className="bi bi-star-fill" aria-hidden="true" />} <strong>{product.reviews > 0 ? `${product.rating}/5` : 'No reviews yet'}</strong> <span>{product.reviews > 0 ? `${product.reviews} verified customer review(s)` : 'Ratings appear after verified customer reviews.'}</span></div>
              <p className="detail-description">{product.description}</p>
              <div className="detail-price-row">
                <strong>{formatRupees(product.priceInRupees)}</strong>
                {product.originalPriceInRupees > product.priceInRupees && <><del>{formatRupees(product.originalPriceInRupees)}</del><span>Save {formatRupees(priceOff)}</span></>}
              </div>
              <p className={`detail-availability ${product.inStock ? 'is-available' : 'is-unavailable'}`}>
                <i className={`bi ${product.inStock ? 'bi-check-circle-fill' : 'bi-x-circle-fill'}`} aria-hidden="true" />
                {product.inStock ? `${product.stock} sample unit(s) currently listed` : 'Currently out of stock'}
              </p>
              <div className="detail-actions">
                <button className="commerce-primary-button" type="button" disabled={!product.inStock} onClick={() => addToCart(product)}>
                  <i className="bi bi-bag-plus" aria-hidden="true" /> Add to cart
                </button>
                <button className={`detail-wishlist-button ${isWishlisted ? 'is-active' : ''}`} type="button" aria-pressed={isWishlisted} onClick={() => toggleWishlist(product.id)}>
                  <i className={`bi ${isWishlisted ? 'bi-heart-fill' : 'bi-heart'}`} aria-hidden="true" />
                  {isWishlisted ? 'Saved to wishlist' : 'Add to wishlist'}
                </button>
              </div>
              <div className="detail-promise-list">
                <span><i className="bi bi-truck" aria-hidden="true" /> Free demo delivery</span>
                <span><i className="bi bi-arrow-repeat" aria-hidden="true" /> Easy 30-day returns</span>
                <span><i className="bi bi-shield-check" aria-hidden="true" /> Secure checkout demo</span>
              </div>
              <p className="detail-demo-note">Sample catalogue entry; product model, stock and price require supplier verification. Brand names do not imply an official partnership. Checkout uses a simulated demo payment or Cash on Delivery.</p>
            </div>
          </div>
        </div>
      </section>

      <section className="product-reviews-section" aria-labelledby="product-reviews-heading">
        <div className="container">
          <div className="commerce-page-heading">
            <div>
              <p className="commerce-eyebrow">CUSTOMER FEEDBACK</p>
              <h2 id="product-reviews-heading">Verified customer reviews</h2>
              <p>{reviewSummary.count} customer review{reviewSummary.count === 1 ? '' : 's'}{reviewSummary.averageRating ? ` · ${reviewSummary.averageRating}/5 average` : ''}</p>
              <small>Ratings and review counts reflect verified customer reviews stored by ShopSphere. Review submission requires a qualifying purchase.</small>
            </div>
          </div>
          {reviewMessage && <p className="form-feedback" role="status">{reviewMessage}</p>}
          <div className="product-reviews-layout">
            {!isDemoMode && <form className="product-review-form" onSubmit={submitReview}>
              <h3>Write a review</h3>
              <label>Rating
                <select value={reviewDraft.rating} onChange={(event) => setReviewDraft((current) => ({ ...current, rating: Number(event.target.value) }))}>
                  {[5, 4, 3, 2, 1].map((rating) => <option value={rating} key={rating}>{rating} star{rating === 1 ? '' : 's'}</option>)}
                </select>
              </label>
              <label>Review title
                <input value={reviewDraft.title} maxLength="120" minLength="3" onChange={(event) => setReviewDraft((current) => ({ ...current, title: event.target.value }))} required />
              </label>
              <label>Your feedback
                <textarea value={reviewDraft.comment} maxLength="2000" minLength="5" rows="4" onChange={(event) => setReviewDraft((current) => ({ ...current, comment: event.target.value }))} required />
              </label>
              <button className="commerce-primary-button" type="submit" disabled={reviewBusy}>{reviewBusy ? 'Saving…' : 'Submit verified review'}</button>
              <small>Sign in with the account used for a paid order of this product to submit feedback.</small>
            </form>}
            {isDemoMode && <div className="intelligence-sample-banner">Reviews require the live backend and are disabled in Demo Mode.</div>}
            <div className="product-review-list">
              {reviews.length === 0
                ? <p className="commerce-empty-state">No customer-written reviews yet.</p>
                : reviews.map((review) => (
                  <article className="product-review-card" key={review.id}>
                    <div className="product-review-card-heading"><strong>{review.title}</strong><span>{review.rating}/5</span></div>
                    <p>{review.comment}</p>
                    <small>Verified purchase · {review.customerName} · {new Date(review.createdAt).toLocaleDateString()}</small>
                  </article>
                ))}
            </div>
          </div>
        </div>
      </section>

      {recommendations.error && <section className="related-products-section"><div className="container"><p role="status">Brand recommendations could not be loaded: {recommendations.error}</p></div></section>}
      {!recommendations.error && recommendations.id === product.id && !recommendations.sameBrand.length && (
        <section className="related-products-section"><div className="container"><p className="commerce-empty-state">There are no other active products from {product.brandName || product.brand} yet.</p></div></section>
      )}
      {recommendationGroups.filter((group) => group.items.length > 0).map((group) => (
        <section className="related-products-section" key={group.id}>
          <div className="container">
            <div className="commerce-page-heading">
              <div><p className="commerce-eyebrow">{group.eyebrow}</p><h2>{group.title}</h2></div>
              <Link className="commerce-text-link" to={`/products?${group.id === 'brand'
                ? `brand=${encodeURIComponent(product.brandName || product.brand)}`
                : `category=${encodeURIComponent(product.category)}`}`}
              >
                Shop all <i className="bi bi-arrow-right" aria-hidden="true" />
              </Link>
            </div>
            <div className="wishlist-product-grid">
              {renderRecommendationCards(group.items)}
            </div>
          </div>
        </section>
      ))}
    </>
  )
}

export default ProductDetailsPage
