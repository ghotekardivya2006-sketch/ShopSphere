import { useEffect, useState } from 'react'
import AnnouncementBar from '../components/AnnouncementBar.jsx'
import Benefits from '../components/Benefits.jsx'
import BrandShowcase from '../components/BrandShowcase.jsx'
import CategorySection from '../components/CategorySection.jsx'
import Footer from '../components/Footer.jsx'
import FlashSale from '../components/FlashSale.jsx'
import HeroSection from '../components/HeroSection.jsx'
import Navbar from '../components/Navbar.jsx'
import Newsletter from '../components/Newsletter.jsx'
import PromoBanner from '../components/PromoBanner.jsx'
import ProductSection from '../components/ProductSection.jsx'
import Reviews from '../components/Reviews.jsx'
import { useStore } from '../context/useStore.js'
import { getPersonalizedRecommendations } from '../data/customerIntelligence.js'
import { apiRequest } from '../data/apiClient.js'
import { isDemoMode } from '../data/demoMode.js'

function filterProducts(products, query) {
  const normalizedQuery = query.trim().toLowerCase()
  return products.filter((product) => (
    product.name.toLowerCase().includes(normalizedQuery)
    || product.brand.toLowerCase().includes(normalizedQuery)
  ))
}

function HomePage() {
  const { products, categories, brandDirectory, wishlist, search, addToCart, toggleWishlist, activity } = useStore()
  const [offers, setOffers] = useState([])

  useEffect(() => {
    if (isDemoMode) return undefined
    let active = true
    apiRequest('/api/products/offers')
      .then(({ offers: activeOffers }) => { if (active) setOffers(activeOffers) })
      .catch((error) => console.error('ShopSphere promotions could not be loaded.', error))
    return () => { active = false }
  }, [])

  const visibleTrending = filterProducts(
    products.filter((product) => product.popularity > 0)
      .sort((first, second) => second.popularity - first.popularity || second.purchases - first.purchases),
    search,
  ).slice(0, 8)
  const visibleRecommendations = filterProducts(
    getPersonalizedRecommendations({ products, activity, wishlist }).map(({ product }) => product),
    search,
  )
  const visibleBestSellers = filterProducts(
    products.filter((product) => product.purchases > 0)
      .sort((first, second) => second.purchases - first.purchases || second.popularity - first.popularity),
    search,
  ).slice(0, 8)
  const visibleUnder499 = filterProducts(products.filter((product) => product.priceInRupees <= 499), search).slice(0, 8)
  const visibleNewArrivals = filterProducts(
    [...products].sort((first, second) => second.arrivalOrder - first.arrivalOrder),
    search,
  ).slice(0, 8)
  const flashSaleOffer = offers.find((offer) => offer.offerType === 'flash_sale')

  return (
    <>
      <AnnouncementBar />
      <Navbar />
      <main>
        <HeroSection />
        <PromoBanner />
        <CategorySection categories={categories} />
        {flashSaleOffer && <FlashSale offer={flashSaleOffer} />}
        {offers.length > 0 && <section className="container py-4" aria-labelledby="marketplace-offers-title">
          <div className="commerce-page-heading"><div><p className="commerce-eyebrow">SHOPSPHERE OFFERS</p><h2 id="marketplace-offers-title">Current marketplace offers</h2><p>Owner-managed promotions valid for the dates and usage limits shown.</p></div></div>
          <div className="d-flex flex-wrap gap-3">{offers.map((offer) => <article className="card p-3 shadow-sm rounded-4" style={{ flex: '1 1 260px' }} key={offer._id}>
            <span className="admin-tag">{offer.offerType.replaceAll('_', ' ')}</span><h3>{offer.name}</h3><p>{offer.message}</p>
            {offer.couponCode && <p><strong>{offer.couponCode}</strong> · {offer.discountPercent}% off at checkout</p>}
            {offer.endsAt && <small>Ends {new Date(offer.endsAt).toLocaleDateString()}</small>}
          </article>)}</div>
        </section>}
        <BrandShowcase brands={brandDirectory} limit={19} />
        {visibleTrending.length > 0 && <ProductSection
          id="trending"
          eyebrow="The good stuff, right now"
          title="Trending products"
          description="Products with actual consented views, likes, and cart activity."
          products={visibleTrending}
          wishlist={wishlist}
          onToggleWishlist={toggleWishlist}
          onAddToCart={addToCart}
        />}
        {visibleUnder499.length > 0 && <ProductSection
          id="under-499"
          eyebrow="Little prices, useful finds"
          title="Products under ₹499"
          description="Browse sample listings at everyday-friendly price points."
          products={visibleUnder499}
          wishlist={wishlist}
          onToggleWishlist={toggleWishlist}
          onAddToCart={addToCart}
          variant="soft"
        />}
        {visibleNewArrivals.length > 0 && <ProductSection
          id="new-arrivals"
          eyebrow="Fresh in the catalogue"
          title="New arrivals"
          description="Recently added sample listings from across the marketplace."
          products={visibleNewArrivals}
          wishlist={wishlist}
          onToggleWishlist={toggleWishlist}
          onAddToCart={addToCart}
        />}
        {visibleRecommendations.length > 0 && <ProductSection
          id="recommendations"
          eyebrow="A little something for you"
          title="Picked Just for You"
          description="Considered picks for your next favorite thing."
          products={visibleRecommendations}
          wishlist={wishlist}
          onToggleWishlist={toggleWishlist}
          onAddToCart={addToCart}
          variant="soft"
        />}
        {visibleBestSellers.length > 0 && <ProductSection
          id="best-sellers"
          eyebrow="Tried, loved, reordered"
          title="Best sellers"
          description="Products with collected purchases recorded in ShopSphere."
          products={visibleBestSellers}
          wishlist={wishlist}
          onToggleWishlist={toggleWishlist}
          onAddToCart={addToCart}
        />}
        <Benefits />
        <Reviews />
        <Newsletter />
      </main>
      <Footer />
    </>
  )
}

export default HomePage
