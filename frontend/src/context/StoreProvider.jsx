import { useCallback, useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { categories as categoryPresentation } from '../data/storeData.js'
import { getAnonymousSessionId, readAnalyticsConsent, readStoredAnonymousSessionId, sendActivityEvents, writeAnalyticsConsent } from '../data/activityTracking.js'
import { apiRequest, apiUrl } from '../data/apiClient.js'
import { demoBrandDirectory, demoBrands, demoCategories, demoProducts } from '../data/demoCatalogue.js'
import { isDemoMode } from '../data/demoMode.js'
import { StoreContext } from './StoreContext.js'

const STORAGE_KEY = 'shopsphere-store-v1'
const STORAGE_VERSION = 1

function createEmptyStore() {
  return {
    cart: [],
    wishlist: [],
    orders: [],
    account: null,
    activity: { recentlyViewed: [], categories: [], budgetPreference: null },
  }
}

function loadStore() {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY)
    if (!stored) return createEmptyStore()

    const parsed = JSON.parse(stored)
    const hasValidShape = parsed?.version === STORAGE_VERSION
      && Array.isArray(parsed.cart)
      && Array.isArray(parsed.wishlist)
      && Array.isArray(parsed.orders)
      && parsed.cart.every((item) => typeof item.productId === 'string' && Number.isInteger(item.quantity) && item.quantity > 0)
      && parsed.wishlist.every((id) => typeof id === 'string')

    if (!hasValidShape) {
      throw new Error('Stored ShopSphere data has an unsupported format.')
    }

    return {
      cart: parsed.cart,
      wishlist: parsed.wishlist,
      orders: parsed.orders,
      account: parsed.account && typeof parsed.account.email === 'string' ? parsed.account : null,
      activity: {
        recentlyViewed: Array.isArray(parsed.activity?.recentlyViewed)
          ? parsed.activity.recentlyViewed.filter((id) => typeof id === 'string')
          : [],
        categories: Array.isArray(parsed.activity?.categories)
          ? parsed.activity.categories.filter((category) => typeof category === 'string')
          : [],
        budgetPreference: Number.isFinite(parsed.activity?.budgetPreference) && parsed.activity.budgetPreference > 0
          ? parsed.activity.budgetPreference
          : null,
      },
    }
  } catch (error) {
    console.error('Unable to load ShopSphere saved data.', error)
    return createEmptyStore()
  }
}

function makeOrderId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `SS-${crypto.randomUUID().slice(0, 8).toUpperCase()}`
  }

  return `SS-${Date.now().toString(36).toUpperCase()}`
}

export function StoreProvider({ children }) {
  const [store, setStore] = useState(loadStore)
  const [products, setProducts] = useState(() => isDemoMode ? demoProducts : [])
  const [categories, setCategories] = useState(() => isDemoMode ? demoCategories : categoryPresentation)
  const [brands, setBrands] = useState(() => isDemoMode ? demoBrands : [])
  const [brandDirectory, setBrandDirectory] = useState(() => isDemoMode ? demoBrandDirectory : [])
  const [catalogueLoading, setCatalogueLoading] = useState(!isDemoMode)
  const storeRef = useRef(store)
  const [notice, setNotice] = useState(null)
  const [search, setSearch] = useState('')
  const [analyticsConsent, setAnalyticsConsentState] = useState(readAnalyticsConsent)
  const [accountStateCustomerId, setAccountStateCustomerId] = useState('')
  const trackingFailureNotified = useRef(false)
  const accountSyncFailureNotified = useRef(false)
  const accountBootstrapVersion = useRef(0)
  const accountSyncQueue = useRef(Promise.resolve())
  const lastTrackedVisit = useRef('')
  const location = useLocation()
  const previousLocationPath = useRef(location.pathname)

  useEffect(() => {
    if (isDemoMode) return undefined
    let active = true
    Promise.all([
      apiRequest('/api/products?page=1&pageSize=48&sort=popular'),
      apiRequest('/api/products/categories'),
      apiRequest('/api/products/brands'),
    ]).then(([catalogue, categoryData, brandData]) => {
      if (!active) return
      setProducts(catalogue.products)
      setCategories(categoryData.categories.map((category) => ({
        ...categoryPresentation.find((item) => item.name === category.name),
        ...category,
        image: categoryPresentation.find((item) => item.name === category.name)?.image || categoryPresentation[0]?.image || '',
      })))
      setBrands(brandData.brands)
      setBrandDirectory(brandData.brandDetails || brandData.brands.map((name) => ({
        brandId: name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
        name,
        logoUrl: '',
        count: 0,
        featured: false,
      })))
    }).catch((error) => {
      if (!active) return
      console.error('ShopSphere product catalogue could not be loaded.', error)
      setNotice({ message: `The product catalogue could not be loaded: ${error.message}`, type: 'error' })
    }).finally(() => {
      if (active) setCatalogueLoading(false)
    })
    return () => { active = false }
  }, [])

  useEffect(() => {
    if (isDemoMode) return undefined
    const returnedFromOwner = previousLocationPath.current.startsWith('/admin')
      && !location.pathname.startsWith('/admin')
    previousLocationPath.current = location.pathname
    if (!returnedFromOwner) return undefined

    let active = true
    apiRequest('/api/products/brands')
      .then((brandData) => {
        if (!active) return
        setBrands(brandData.brands)
        setBrandDirectory(brandData.brandDetails || [])
      })
      .catch((error) => console.error('ShopSphere brand directory could not be refreshed.', error))
    return () => { active = false }
  }, [location.pathname])

  useEffect(() => {
    if (isDemoMode) return undefined
    const savedIds = [
      ...store.cart.map((item) => item.productId),
      ...store.wishlist,
      ...store.activity.recentlyViewed,
    ]
    const knownIds = new Set(products.map((product) => product.id))
    const missingIds = [...new Set(savedIds)].filter((id) => !knownIds.has(id)).slice(0, 100)
    if (!missingIds.length) return undefined
    let active = true
    apiRequest(`/api/products/lookup?ids=${encodeURIComponent(missingIds.join(','))}`)
      .then(({ products: foundProducts }) => {
        if (active) setProducts((current) => [...current, ...foundProducts.filter((product) => !current.some((item) => item.id === product.id))])
      })
      .catch((error) => {
        if (active) {
          console.error('Saved ShopSphere products could not be loaded.', error)
          setNotice({ message: `Some saved products could not be loaded: ${error.message}`, type: 'error' })
        }
      })
    return () => { active = false }
  }, [products, store.cart, store.wishlist, store.activity.recentlyViewed])

  useEffect(() => {
    if (!notice) return undefined

    const timerId = window.setTimeout(() => setNotice(null), 3200)
    return () => window.clearTimeout(timerId)
  }, [notice])

  const trackActivity = useCallback((eventOrEvents) => {
    if (isDemoMode || !analyticsConsent) return Promise.resolve(null)
    const events = Array.isArray(eventOrEvents) ? eventOrEvents : [eventOrEvents]
    return sendActivityEvents(events).catch((error) => {
      if (!trackingFailureNotified.current) {
        trackingFailureNotified.current = true
        console.error('ShopSphere activity could not be recorded.', error)
        setNotice({ message: 'Activity analytics could not reach ShopSphere. Shopping still works; tracking will retry on your next activity.', type: 'error' })
      }
      return null
    })
  }, [analyticsConsent])

  useEffect(() => {
    if (!analyticsConsent || !location.pathname || location.pathname.startsWith('/admin')) return
    const visitKey = `${analyticsConsent}:${location.pathname}`
    if (lastTrackedVisit.current === visitKey) return
    lastTrackedVisit.current = visitKey
    trackActivity({ eventType: 'site_visited', page: location.pathname })
  }, [analyticsConsent, location.pathname, trackActivity])

  useEffect(() => {
    const normalizedSearch = search.trim()
    if (!analyticsConsent || normalizedSearch.length === 0) return undefined
    const timeoutId = window.setTimeout(() => {
      trackActivity({ eventType: 'product_searched', searchQuery: normalizedSearch, page: location.pathname })
    }, 650)
    return () => window.clearTimeout(timeoutId)
  }, [analyticsConsent, location.pathname, search, trackActivity])

  const cartFingerprint = store.cart.map((item) => `${item.productId}:${item.quantity}`).join('|')
  useEffect(() => {
    if (isDemoMode || !analyticsConsent || !cartFingerprint || location.pathname === '/checkout') return undefined
    const recordAbandonedCart = () => {
      try {
        const groupId = crypto.randomUUID()
        const events = storeRef.current.cart.map((item) => ({
          eventType: 'cart_abandoned',
          productId: item.productId,
          groupId,
          page: location.pathname,
        }))
        const payload = JSON.stringify({ sessionId: getAnonymousSessionId(), events })
        if (!navigator.sendBeacon(apiUrl('/api/activity/events'), new Blob([payload], { type: 'application/json' }))) {
          console.error('The browser could not queue the ShopSphere cart activity event.')
        }
      } catch (error) {
        console.error('Unable to queue the ShopSphere cart activity event.', error)
      }
    }
    window.addEventListener('pagehide', recordAbandonedCart)
    return () => window.removeEventListener('pagehide', recordAbandonedCart)
  }, [analyticsConsent, cartFingerprint, location.pathname])

  const updateAnalyticsConsent = async (consented) => {
    if (isDemoMode) {
      writeAnalyticsConsent(consented)
      setAnalyticsConsentState(consented)
      return true
    }
    try {
      const sessionId = consented ? getAnonymousSessionId() : readStoredAnonymousSessionId()
      if (!consented) {
        writeAnalyticsConsent(false)
        setAnalyticsConsentState(false)
      }
      await apiRequest('/api/privacy/anonymous-consent', {
        method: 'PUT',
        body: JSON.stringify({ analyticsConsent: consented, ...(sessionId ? { sessionId } : {}) }),
      })
      writeAnalyticsConsent(consented)
      setAnalyticsConsentState(consented)
      trackingFailureNotified.current = false
      return true
    } catch (error) {
      if (consented) {
        writeAnalyticsConsent(false)
        setAnalyticsConsentState(false)
      }
      console.error('Unable to synchronize ShopSphere analytics consent.', error)
      setNotice({
        message: consented
          ? 'ShopSphere could not confirm your consent. Activity tracking remains off until you try again.'
          : 'Tracking is disabled in this browser. The server could not confirm the opt-out until it reconnects.',
        type: 'error',
      })
      return false
    }
  }

  const commitStore = useCallback((update) => {
    const nextStore = typeof update === 'function' ? update(storeRef.current) : update
    storeRef.current = nextStore
    setStore(nextStore)

    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({
        version: STORAGE_VERSION,
        ...nextStore,
      }))
    } catch (error) {
      console.error('Unable to save ShopSphere data.', error)
      setNotice({ message: 'Your browser could not save this change. Check available storage.', type: 'error' })
    }
  }, [])

  useEffect(() => {
    if (isDemoMode) return undefined
    let active = true
    const bootstrapVersion = accountBootstrapVersion.current
    const hydrateAccount = async () => {
      try {
        const { customer } = await apiRequest('/api/auth/me')
        if (!active || bootstrapVersion !== accountBootstrapVersion.current) return
        const saved = await apiRequest('/api/auth/store-state')
        if (!active || bootstrapVersion !== accountBootstrapVersion.current) return
        const account = { id: customer.id, name: customer.name, email: customer.email }
        commitStore((current) => ({
          ...current,
          account,
          cart: saved.cart,
          wishlist: saved.wishlist,
          activity: { ...current.activity, recentlyViewed: saved.recentlyViewed },
        }))
        setAccountStateCustomerId(customer.id)
      } catch (error) {
        if (!active || bootstrapVersion !== accountBootstrapVersion.current) return
        setAccountStateCustomerId('')
        if (error.status === 401 || error.status === 403) {
          if (storeRef.current.account) commitStore((current) => ({ ...current, account: null }))
          return
        }
        if (storeRef.current.account) {
          setNotice({ message: 'Your ShopSphere account data could not be refreshed from MongoDB. Reconnect before making account changes.', type: 'error' })
        }
      }
    }
    hydrateAccount()
    return () => { active = false }
  }, [commitStore])

  useEffect(() => {
    if (isDemoMode || !accountStateCustomerId || store.account?.id !== accountStateCustomerId) return undefined
    const payload = {
      cart: store.cart,
      wishlist: store.wishlist,
      recentlyViewed: store.activity.recentlyViewed,
    }
    const timeoutId = window.setTimeout(() => {
      const request = accountSyncQueue.current
        .catch(() => undefined)
        .then(() => apiRequest('/api/auth/store-state', {
          method: 'PUT',
          body: JSON.stringify(payload),
        }))
      accountSyncQueue.current = request
      request.catch((error) => {
        if (accountStateCustomerId !== storeRef.current.account?.id || accountSyncFailureNotified.current) return
        accountSyncFailureNotified.current = true
        console.error('Unable to persist ShopSphere account shopping data.', error)
        setNotice({ message: 'Your cart or wishlist could not be saved to your account. Check your connection and try again.', type: 'error' })
      })
    }, 350)
    return () => window.clearTimeout(timeoutId)
  }, [accountStateCustomerId, store.account?.id, store.cart, store.wishlist, store.activity.recentlyViewed])

  const addToCart = (product, quantity = 1) => {
    if (!product?.id || !Number.isInteger(quantity) || quantity < 1) {
      setNotice({ message: 'This product could not be added to your cart.', type: 'error' })
      return
    }
    if (product.inStock === false) {
      setNotice({ message: `${product.name} is currently out of stock.`, type: 'error' })
      return
    }
    const currentQuantity = storeRef.current.cart.find((item) => item.productId === product.id)?.quantity || 0
    if (currentQuantity + quantity > 10) {
      setNotice({ message: 'You can add up to 10 of this product to your cart.', type: 'error' })
      return
    }

    commitStore((current) => {
      const existing = current.cart.find((item) => item.productId === product.id)
      const cart = existing
        ? current.cart.map((item) => item.productId === product.id
          ? { ...item, quantity: item.quantity + quantity }
          : item)
        : [...current.cart, { productId: product.id, quantity }]
      return { ...current, cart }
    })
    trackActivity({ eventType: 'cart_added', productId: product.id, page: location.pathname })
    setNotice({ message: `${product.name} added to your cart.`, type: 'success' })
  }

  const updateCartQuantity = (productId, quantity) => {
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 10) return
    const previousQuantity = storeRef.current.cart.find((item) => item.productId === productId)?.quantity
    commitStore((current) => ({
      ...current,
      cart: current.cart.map((item) => item.productId === productId ? { ...item, quantity } : item),
    }))
    if (Number.isInteger(previousQuantity) && quantity < previousQuantity) {
      trackActivity({ eventType: 'cart_removed', productId, page: location.pathname })
    }
  }

  const removeFromCart = (productId) => {
    const productWasInCart = storeRef.current.cart.some((item) => item.productId === productId)
    if (!productWasInCart) return

    commitStore((current) => ({
      ...current,
      cart: current.cart.filter((item) => item.productId !== productId),
    }))
    trackActivity({ eventType: 'cart_removed', productId, page: location.pathname })
    setNotice({ message: 'Product removed from your cart.', type: 'success' })
  }

  const toggleWishlist = (productId) => {
    const isWishlisted = storeRef.current.wishlist.includes(productId)
    commitStore((current) => ({
      ...current,
      wishlist: isWishlisted
        ? current.wishlist.filter((id) => id !== productId)
        : [...current.wishlist, productId],
    }))
    trackActivity(isWishlisted
      ? { eventType: 'wishlist_removed', productId, page: location.pathname }
      : [
          { eventType: 'product_liked', productId, page: location.pathname },
          { eventType: 'wishlist_added', productId, page: location.pathname },
        ])
    setNotice({
      message: isWishlisted ? 'Removed from your wishlist.' : 'Added to your wishlist.',
      type: 'success',
    })
  }

  const placeOrder = ({ customer, coupon }) => {
    if (storeRef.current.cart.length === 0) return null

    const items = storeRef.current.cart
      .map((cartItem) => {
        const product = products.find((item) => item.id === cartItem.productId)
        return product ? { ...product, quantity: cartItem.quantity } : null
      })
      .filter(Boolean)

    if (items.length === 0) return null

    const subtotal = items.reduce((sum, item) => sum + item.priceInRupees * item.quantity, 0)
    const originalSubtotal = items.reduce((sum, item) => sum + item.originalPriceInRupees * item.quantity, 0)
    const productDiscount = originalSubtotal - subtotal
    const couponDiscount = coupon?.valid ? Math.min(coupon.amount, subtotal) : 0
    const order = {
      id: makeOrderId(),
      createdAt: new Date().toISOString(),
      customer: {
        name: customer.name.trim(),
        email: customer.email.trim(),
        phone: customer.phone.trim(),
        address: customer.address.trim(),
      },
      items,
      subtotal,
      originalSubtotal,
      productDiscount,
      couponCode: coupon?.valid ? coupon.code : '',
      couponDiscount,
      discount: productDiscount + couponDiscount,
      deliveryCharges: 0,
      total: Math.max(0, subtotal - couponDiscount),
      paymentMethod: 'demo_local',
      paymentStatus: 'Demo only — not processed',
      status: 'Placed',
      isLocalDemo: true,
    }

    commitStore((current) => ({
      ...current,
      cart: [],
      orders: [order, ...current.orders],
    }))
    setNotice({ message: `Demo order ${order.id} saved only in this browser. It was not sent to ShopSphere or MongoDB.`, type: 'success' })
    return order
  }

  const saveAccount = async (account) => {
    if (isDemoMode) {
      setNotice({ message: 'Customer sign-in is unavailable in Demo Mode. You can shop and check out as a guest.', type: 'error' })
      return
    }
    const safeAccount = { id: account.id, name: account.name.trim(), email: account.email.trim() }
    accountBootstrapVersion.current += 1
    setAccountStateCustomerId('')
    const current = storeRef.current
    let synchronized = false
    try {
      let saved = await apiRequest('/api/auth/store-state')
      const hasSavedShoppingData = saved.cart.length || saved.wishlist.length || saved.recentlyViewed.length
      const localShoppingData = {
        cart: current.cart,
        wishlist: current.wishlist,
        recentlyViewed: current.activity.recentlyViewed,
      }
      const hasLocalShoppingData = localShoppingData.cart.length || localShoppingData.wishlist.length || localShoppingData.recentlyViewed.length
      if (!hasSavedShoppingData && hasLocalShoppingData) {
        saved = await apiRequest('/api/auth/store-state', {
          method: 'PUT',
          body: JSON.stringify(localShoppingData),
        })
      }
      commitStore((state) => ({
        ...state,
        account: safeAccount,
        cart: saved.cart,
        wishlist: saved.wishlist,
        activity: { ...state.activity, recentlyViewed: saved.recentlyViewed },
      }))
      accountSyncFailureNotified.current = false
      setAccountStateCustomerId(account.id)
      synchronized = true
    } catch (error) {
      setNotice({
        message: `ShopSphere could not verify your server session or synchronize saved shopping data: ${error.message}`,
        type: 'error',
      })
      throw error
    }
    if (synchronized) setNotice({ message: 'You are signed in to your ShopSphere account.', type: 'success' })
  }

  const clearAccount = () => {
    accountBootstrapVersion.current += 1
    setAccountStateCustomerId('')
    commitStore((current) => ({
      ...current,
      account: null,
      cart: [],
      wishlist: [],
      orders: [],
      activity: { recentlyViewed: [], categories: [], budgetPreference: null },
    }))
    setNotice({ message: 'You have signed out of your ShopSphere account.', type: 'success' })
  }

  const updateAccountProfile = (profile) => {
    commitStore((current) => current.account ? ({
      ...current,
      account: { id: profile.id, name: profile.name, email: profile.email },
    }) : current)
  }

  const recordProductView = (productId) => {
    commitStore((current) => ({
      ...current,
      activity: {
        ...current.activity,
        recentlyViewed: [productId, ...current.activity.recentlyViewed.filter((id) => id !== productId)].slice(0, 16),
      },
    }))
    trackActivity({ eventType: 'product_viewed', productId, page: `/products/${productId}` })
  }

  const recordProductClick = (productId) => {
    trackActivity({ eventType: 'product_clicked', productId, page: location.pathname })
  }

  const recordCategoryInterest = (category) => {
    if (typeof category !== 'string' || !category.trim()) return
    commitStore((current) => ({
      ...current,
      activity: {
        ...current.activity,
        categories: [category, ...current.activity.categories.filter((item) => item !== category)].slice(0, 8),
      },
    }))
    trackActivity({ eventType: 'category_viewed', category: category.trim(), page: location.pathname })
  }

  const saveBudgetPreference = (budgetPreference) => {
    if (!Number.isFinite(budgetPreference) || budgetPreference <= 0) return
    commitStore((current) => ({
      ...current,
      activity: { ...current.activity, budgetPreference },
    }))
  }

  const clearPurchasedCartItems = (items) => {
    if (!Array.isArray(items) || items.length === 0) return
    const purchasedQuantities = new Map(items.map((item) => [item.productId || item.id, item.quantity]))
    commitStore((current) => ({
      ...current,
      cart: current.cart
        .map((item) => ({ ...item, quantity: item.quantity - (purchasedQuantities.get(item.productId) || 0) }))
        .filter((item) => item.quantity > 0),
    }))
  }

  const clearLocalActivityHistory = () => {
    commitStore((current) => ({
      ...current,
      activity: { recentlyViewed: [], categories: [], budgetPreference: null },
    }))
  }

  const cartCount = store.cart.reduce((count, item) => count + item.quantity, 0)
  const value = {
    products,
    categories,
    brands,
    brandDirectory,
    catalogueLoading,
    isDemoMode,
    cart: store.cart,
    cartCount,
    wishlist: store.wishlist,
    orders: store.orders,
    account: isDemoMode ? null : store.account,
    activity: store.activity,
    search,
    setSearch,
    notice,
    analyticsConsent,
    updateAnalyticsConsent,
    trackActivity,
    dismissNotice: () => setNotice(null),
    addToCart,
    updateCartQuantity,
    removeFromCart,
    toggleWishlist,
    placeOrder,
    saveAccount,
    updateAccountProfile,
    clearAccount,
    recordProductView,
    recordProductClick,
    recordCategoryInterest,
    saveBudgetPreference,
    clearPurchasedCartItems,
    clearLocalActivityHistory,
  }

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
}
