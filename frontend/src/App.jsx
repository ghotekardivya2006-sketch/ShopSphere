import { useEffect } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import HomePage from './pages/HomePage.jsx'
import ProductListingPage from './pages/ProductListingPage.jsx'
import ProductDetailsPage from './pages/ProductDetailsPage.jsx'
import BrandDirectoryPage from './pages/BrandDirectoryPage.jsx'
import CartPage from './pages/CartPage.jsx'
import CheckoutPage from './pages/CheckoutPage.jsx'
import WishlistPage from './pages/WishlistPage.jsx'
import OrdersPage from './pages/OrdersPage.jsx'
import AccountPage from './pages/AccountPage.jsx'
import PersonalizedDashboardPage from './pages/PersonalizedDashboardPage.jsx'
import MarketIntelligencePage from './pages/MarketIntelligencePage.jsx'
import ShopByYourLookPage from './pages/ShopByYourLookPage.jsx'
import SmartProductFinderPage from './pages/SmartProductFinderPage.jsx'
import RewardsPage from './pages/RewardsPage.jsx'
import PaymentResultPage from './pages/PaymentResultPage.jsx'
import DemoPaymentPage from './pages/DemoPaymentPage.jsx'
import PrivacyPage from './pages/PrivacyPage.jsx'
import AdminLoginPage from './pages/AdminLoginPage.jsx'
import AdminDashboardPage from './pages/AdminDashboardPage.jsx'
import AdminCustomersPage from './pages/AdminCustomersPage.jsx'
import AdminCustomerDetailsPage from './pages/AdminCustomerDetailsPage.jsx'
import AdminProductPerformancePage from './pages/AdminProductPerformancePage.jsx'
import AdminCampaignsPage from './pages/AdminCampaignsPage.jsx'
import AdminExportsPage from './pages/AdminExportsPage.jsx'
import AdminFeedbackPage from './pages/AdminFeedbackPage.jsx'
import AdminOrdersPage from './pages/AdminOrdersPage.jsx'
import AdminCataloguePage from './pages/AdminCataloguePage.jsx'
import AdminBrandsPage from './pages/AdminBrandsPage.jsx'
import AdminLayout from './components/AdminLayout.jsx'
import PrivacyConsentBanner from './components/PrivacyConsentBanner.jsx'
import DemoModeBanner from './components/DemoModeBanner.jsx'
import StorePageLayout from './components/StorePageLayout.jsx'
import StoreNotice from './components/StoreNotice.jsx'

function ScrollToHash() {
  const { pathname, hash } = useLocation()

  useEffect(() => {
    if (!hash) return undefined
    const frame = window.requestAnimationFrame(() => {
      document.getElementById(decodeURIComponent(hash.slice(1)))?.scrollIntoView({ block: 'start' })
    })
    return () => window.cancelAnimationFrame(frame)
  }, [pathname, hash])

  return null
}

function App() {
  return (
    <>
      <ScrollToHash />
      <DemoModeBanner />
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/products" element={<ProductListingPage />} />
        <Route path="/brands" element={<BrandDirectoryPage />} />
        <Route path="/shop" element={<Navigate to="/products" replace />} />
        <Route path="/products/:productId" element={<StorePageLayout><ProductDetailsPage /></StorePageLayout>} />
        <Route path="/cart" element={<StorePageLayout><CartPage /></StorePageLayout>} />
        <Route path="/checkout" element={<StorePageLayout><CheckoutPage /></StorePageLayout>} />
        <Route path="/wishlist" element={<StorePageLayout><WishlistPage /></StorePageLayout>} />
        <Route path="/orders" element={<StorePageLayout><OrdersPage /></StorePageLayout>} />
        <Route path="/orders/:orderId" element={<StorePageLayout><OrdersPage /></StorePageLayout>} />
        <Route path="/login" element={<StorePageLayout><AccountPage /></StorePageLayout>} />
        <Route path="/register" element={<StorePageLayout><AccountPage /></StorePageLayout>} />
        <Route path="/dashboard" element={<StorePageLayout><PersonalizedDashboardPage /></StorePageLayout>} />
        <Route path="/market-intelligence" element={<StorePageLayout><MarketIntelligencePage /></StorePageLayout>} />
        <Route path="/shop-by-your-look" element={<StorePageLayout><ShopByYourLookPage /></StorePageLayout>} />
        <Route path="/product-finder" element={<StorePageLayout><SmartProductFinderPage /></StorePageLayout>} />
        <Route path="/rewards" element={<StorePageLayout><RewardsPage /></StorePageLayout>} />
        <Route path="/payment/:outcome/:orderId" element={<StorePageLayout><PaymentResultPage /></StorePageLayout>} />
        <Route path="/payment/demo/:orderId" element={<StorePageLayout><DemoPaymentPage /></StorePageLayout>} />
        <Route path="/privacy" element={<StorePageLayout><PrivacyPage /></StorePageLayout>} />
        <Route path="/admin/login" element={<AdminLoginPage />} />
        <Route path="/admin" element={<AdminLayout />}>
          <Route index element={<Navigate to="dashboard" replace />} />
          <Route path="dashboard" element={<AdminDashboardPage />} />
          <Route path="customers" element={<AdminCustomersPage />} />
          <Route path="customers/:customerId" element={<AdminCustomerDetailsPage />} />
          <Route path="products" element={<AdminCataloguePage />} />
          <Route path="brands" element={<AdminBrandsPage />} />
          <Route path="product-analytics" element={<AdminProductPerformancePage />} />
          <Route path="orders" element={<AdminOrdersPage />} />
          <Route path="feedback" element={<AdminFeedbackPage />} />
          <Route path="campaigns" element={<AdminCampaignsPage />} />
          <Route path="reports" element={<AdminExportsPage />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <PrivacyConsentBanner />
      <StoreNotice />
    </>
  )
}

export default App
