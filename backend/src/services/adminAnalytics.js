import { ActivityEvent } from '../models/ActivityEvent.js'
import { Customer } from '../models/Customer.js'
import { ShopOrder } from '../models/ShopOrder.js'
import { Product } from '../models/Product.js'

export const activityRetentionDays = 180
export const customerSegments = [
  { key: 'window_shoppers', label: 'Window Shoppers', criteria: 'At least one product view or click in the last 180 days and no verified paid orders.', strategy: 'Share useful product information and low-pressure first-order offers.' },
  { key: 'discount_lovers', label: 'Discount Lovers', criteria: 'Recorded product and coupon discounts are at least 20% of original paid order value.', strategy: 'Highlight transparent savings and relevant, time-limited offers.' },
  { key: 'premium_buyers', label: 'Premium Buyers', criteria: 'Verified lifetime paid order total is at least ₹25,000.', strategy: 'Feature premium collections, early access, and service benefits.' },
  { key: 'fashion_lovers', label: 'Fashion Lovers', criteria: 'At least half of recorded paid product value is Fashion, or a Fashion activity event exists within 180 days.', strategy: 'Show new fashion arrivals and complementary accessories.' },
  { key: 'loyal_customers', label: 'Loyal Customers', criteria: 'Three or more verified paid orders.', strategy: 'Recognize repeat purchases with loyalty benefits and previews.' },
  { key: 'cart_abandoners', label: 'Cart Abandoners', criteria: 'A cart abandonment event exists within the 180-day retention window.', strategy: 'Offer a consent-based cart reminder; do not send without marketing consent.' },
]

const retentionCutoff = () => new Date(Date.now() - activityRetentionDays * 24 * 60 * 60 * 1000)

function sumOrderItems(orders, selector) {
  return orders.reduce((total, order) => total + (order.items || []).reduce(selector, 0), 0)
}

function buildActivityRows(events, customersById = new Map()) {
  return events.map((event) => {
    const customer = event.customerId ? customersById.get(String(event.customerId)) : null
    const customerName = event.customerName || customer?.name || ''
    return {
      id: String(event._id),
      eventType: event.eventType,
      productId: event.productId,
      productName: event.productName || '',
      category: event.category,
      occurredAt: event.occurredAt,
      customerName,
      customerEmail: event.customerEmail || customer?.email || '',
      visitor: event.customerId ? customerName || String(event.customerId) : 'Anonymous visitor',
    }
  })
}

export function resolveDateRange({ range = '30d', from, to } = {}, now = new Date()) {
  const endOfDay = (day) => new Date(`${day}T23:59:59.999Z`)
  if (range === 'custom') {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(from || '') || !/^\d{4}-\d{2}-\d{2}$/.test(to || '')) {
      throw new Error('Choose a valid start and end date.')
    }
    const start = new Date(`${from}T00:00:00.000Z`)
    const end = endOfDay(to)
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())
        || start.toISOString().slice(0, 10) !== from
        || end.toISOString().slice(0, 10) !== to
        || start > end) {
      throw new Error('The date range is invalid.')
    }
    return { start, end, key: 'custom' }
  }

  const dayCount = { today: 1, '7d': 7, '30d': 30, '90d': 90 }[range]
  if (!dayCount) throw new Error('Choose today, 7d, 30d, 90d, or a custom date range.')
  const today = now.toISOString().slice(0, 10)
  const start = new Date(`${today}T00:00:00.000Z`)
  start.setUTCDate(start.getUTCDate() - dayCount + 1)
  return { start, end: now, key: range }
}

export function countReturningCustomers(paidOrders, priorCustomerIds) {
  const priorCustomers = new Set(priorCustomerIds.map(String))
  return new Set(paidOrders
    .map((order) => String(order.customerId))
    .filter((customerId) => priorCustomers.has(customerId))).size
}

export function countAbandonedCarts(events) {
  const groups = new Set()
  events.forEach((event, index) => {
    if (event.eventType === 'cart_abandoned') {
      groups.add(event.groupId || event._id || `legacy-${index}`)
    }
  })
  return groups.size
}

export function countActivity(events, eventType) {
  return events.reduce((total, event) => total + Number(event.eventType === eventType), 0)
}

export function classifyCustomer({ paidOrders = [], events = [] }) {
  const categoriesByRevenue = new Map()
  const totalItemRevenue = sumOrderItems(paidOrders, (sum, item) => {
    const value = Number(item.priceInRupees) * Number(item.quantity)
    categoriesByRevenue.set(item.category, (categoriesByRevenue.get(item.category) || 0) + value)
    return sum + value
  })
  const originalTotal = paidOrders.reduce((sum, order) => sum + Number(order.originalSubtotal || order.subtotal || 0), 0)
  const orderSavings = paidOrders.reduce((sum, order) => sum + Number(order.productDiscount || 0) + Number(order.couponDiscount || 0), 0)
  const eventCategories = new Set(events.map((event) => event.category || '').filter(Boolean))
  const fashionRevenue = categoriesByRevenue.get('Fashion') || 0
  const segments = []

  if (paidOrders.length === 0 && events.some((event) => ['product_viewed', 'product_clicked'].includes(event.eventType))) {
    segments.push('window_shoppers')
  }
  if (originalTotal > 0 && orderSavings / originalTotal >= 0.2) segments.push('discount_lovers')
  if (paidOrders.reduce((sum, order) => sum + Number(order.total || 0), 0) >= 25000) segments.push('premium_buyers')
  if ((totalItemRevenue > 0 && fashionRevenue / totalItemRevenue >= 0.5) || eventCategories.has('Fashion')) {
    segments.push('fashion_lovers')
  }
  if (paidOrders.length >= 3) segments.push('loyal_customers')
  if (events.some((event) => event.eventType === 'cart_abandoned')) segments.push('cart_abandoners')
  return segments
}

export function buildCustomerSummary(customer, orders = [], events = []) {
  const categoryCounts = new Map()
  const brandCounts = new Map()
  const addPreference = (map, key, amount = 1) => {
    if (key) map.set(key, (map.get(key) || 0) + amount)
  }

  for (const order of orders) {
    for (const item of order.items || []) {
      addPreference(categoryCounts, item.category, item.quantity)
      addPreference(brandCounts, item.brand, item.quantity)
    }
  }
  for (const event of events) {
    addPreference(categoryCounts, event.category)
    addPreference(brandCounts, event.brand)
  }

  const byRecent = [...events].sort((a, b) => new Date(b.occurredAt) - new Date(a.occurredAt))
  const recentlyViewed = []
  const viewedIds = new Set()
  for (const event of byRecent) {
    if (event.eventType !== 'product_viewed' || viewedIds.has(event.productId)) continue
    if (!event.productId || !event.productName) continue
    viewedIds.add(event.productId)
    recentlyViewed.push({
      id: event.productId,
      name: event.productName,
      brand: event.brand || '',
      category: event.category || '',
      viewedAt: event.occurredAt,
    })
    if (recentlyViewed.length === 8) break
  }

  const wishlistState = new Map()
  for (const event of byRecent) {
    if (!event.productId || wishlistState.has(event.productId)) continue
    if (event.eventType === 'wishlist_added') wishlistState.set(event.productId, true)
    if (event.eventType === 'wishlist_removed') wishlistState.set(event.productId, false)
  }
  const wishlistProducts = [...wishlistState]
    .filter(([, isWishlisted]) => isWishlisted)
    .map(([id]) => {
      const event = byRecent.find((entry) => entry.productId === id)
      return event?.productName ? {
        id,
        name: event.productName,
        brand: event.brand || '',
        category: event.category || '',
      } : null
    })
    .filter(Boolean)

  const totalSpend = orders.reduce((sum, order) => sum + Number(order.total || 0), 0)
  const countEventsOfType = (eventType) => events.reduce((total, event) => total + Number(event.eventType === eventType), 0)
  const orderDates = orders.map((order) => order.paidAt || order.createdAt).filter(Boolean)
  const eventDates = events.map((event) => event.occurredAt).filter(Boolean)
  const lastActiveAt = [customer.lastActiveAt, customer.updatedAt, ...orderDates, ...eventDates]
    .filter(Boolean)
    .map((date) => new Date(date))
    .sort((a, b) => b - a)[0] || null
  const sortCounts = (map) => [...map.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([name]) => name)

  return {
    id: String(customer._id),
    name: customer.name,
    email: customer.email,
    registrationDate: customer.createdAt,
    totalOrders: orders.length,
    totalPurchases: orders.length,
    totalSpend,
    productViews: countEventsOfType('product_viewed'),
    productLikes: countEventsOfType('product_liked'),
    wishlistAdditions: countEventsOfType('wishlist_added'),
    cartAdditions: countEventsOfType('cart_added'),
    favouriteCategories: sortCounts(categoryCounts),
    favouriteBrands: sortCounts(brandCounts),
    recentlyViewed,
    wishlistProducts,
    lastActiveAt,
    segments: classifyCustomer({ paidOrders: orders, events }),
  }
}

export async function loadCustomerSummaries(customerFilter = {}) {
  const customers = await Customer.find({
    role: { $ne: 'admin' },
    ...customerFilter,
  }).select('name email createdAt updatedAt lastActiveAt').sort({ createdAt: -1 }).lean()
  if (customers.length === 0) return []

  const customerIds = customers.map((customer) => customer._id)
  const [orders, events] = await Promise.all([
    ShopOrder.find({ customerId: { $in: customerIds }, paymentStatus: 'paid', paymentMethod: { $ne: 'demo_online' } })
      .select('customerId items total subtotal originalSubtotal productDiscount couponDiscount paymentMethod paidAt createdAt')
      .sort({ paidAt: -1 })
      .lean(),
    ActivityEvent.find({ customerId: { $in: customerIds }, occurredAt: { $gte: retentionCutoff() } })
      .select('customerId eventType productId productName brand category occurredAt')
      .sort({ occurredAt: -1 })
      .lean(),
  ])
  const ordersByCustomer = new Map()
  const eventsByCustomer = new Map()
  for (const order of orders) {
    const key = String(order.customerId)
    ordersByCustomer.set(key, [...(ordersByCustomer.get(key) || []), order])
  }
  for (const event of events) {
    const key = String(event.customerId)
    eventsByCustomer.set(key, [...(eventsByCustomer.get(key) || []), event])
  }
  return customers.map((customer) => {
    const key = String(customer._id)
    return buildCustomerSummary(customer, ordersByCustomer.get(key), eventsByCustomer.get(key))
  })
}

export async function getCustomerSegments(customerId) {
  const summaries = await loadCustomerSummaries({ _id: customerId })
  return summaries[0]?.segments || []
}

export async function getOverview(range) {
  const paidOrders = await ShopOrder.find({
    paymentStatus: 'paid',
    paymentMethod: { $ne: 'demo_online' },
    paidAt: { $gte: range.start, $lte: range.end },
  }).select('customerId items total paidAt').lean()
  const [totalCustomers, newCustomers, totalOrders, pendingOrders, totalProducts, events, customerSummaries] = await Promise.all([
    Customer.countDocuments({ role: { $ne: 'admin' } }),
    Customer.countDocuments({
      role: { $ne: 'admin' },
      createdAt: { $gte: range.start, $lte: range.end },
    }),
    ShopOrder.countDocuments({ createdAt: { $gte: range.start, $lte: range.end } }),
    ShopOrder.countDocuments({ orderStatus: { $in: ['Placed', 'Processing'] } }),
    Product.countDocuments({ status: 'active' }),
    ActivityEvent.find({ occurredAt: { $gte: new Date(Math.max(range.start.getTime(), retentionCutoff().getTime())), $lte: range.end } })
      .select('eventType productId productName category customerId customerName customerEmail anonymousSessionId groupId occurredAt')
      .lean(),
    loadCustomerSummaries(),
  ])
  const currentCustomerIds = [...new Set(paidOrders.map((order) => String(order.customerId)))]
  const priorCustomerIds = currentCustomerIds.length
    ? await ShopOrder.distinct('customerId', {
      customerId: { $in: currentCustomerIds },
      paymentStatus: 'paid',
      paymentMethod: { $ne: 'demo_online' },
      paidAt: { $lt: range.start },
    })
    : []
  const revenue = paidOrders.reduce((sum, order) => sum + Number(order.total || 0), 0)
  const dailyMap = new Map()
  const dailyVisitsMap = new Map()
  const monthlyMap = new Map()
  const monthlyProductViewsMap = new Map()
  const categoryRevenue = new Map()
  const productSales = new Map()
  const brandSales = new Map()
  for (const order of paidOrders) {
    const paidAt = new Date(order.paidAt)
    const day = paidAt.toISOString().slice(0, 10)
    const month = day.slice(0, 7)
    dailyMap.set(day, (dailyMap.get(day) || 0) + Number(order.total || 0))
    monthlyMap.set(month, (monthlyMap.get(month) || 0) + Number(order.total || 0))
    const itemTotal = (order.items || []).reduce((sum, item) => sum + item.priceInRupees * item.quantity, 0)
    for (const item of order.items || []) {
      const lineValue = item.priceInRupees * item.quantity
      const allocatedRevenue = itemTotal > 0 ? order.total * lineValue / itemTotal : 0
      categoryRevenue.set(item.category, (categoryRevenue.get(item.category) || 0) + allocatedRevenue)
      productSales.set(item.productId, (productSales.get(item.productId) || 0) + item.quantity)
      brandSales.set(item.brand, (brandSales.get(item.brand) || 0) + item.quantity)
    }
  }
  for (const event of events) {
    const date = new Date(event.occurredAt).toISOString().slice(0, 10)
    if (event.eventType === 'site_visited') {
      dailyVisitsMap.set(date, (dailyVisitsMap.get(date) || 0) + 1)
    }
    if (event.eventType === 'product_viewed') {
      const month = date.slice(0, 7)
      monthlyProductViewsMap.set(month, (monthlyProductViewsMap.get(month) || 0) + 1)
    }
  }
  const visitors = new Set(events
    .filter((event) => event.eventType === 'product_viewed' && event.customerId)
    .map((event) => String(event.customerId)))
  const convertedVisitors = new Set(paidOrders.map((order) => String(order.customerId)))
  const trackedConversions = [...convertedVisitors].filter((id) => visitors.has(id)).length
  const dailySales = []
  for (let cursor = new Date(range.start); cursor <= range.end; cursor.setUTCDate(cursor.getUTCDate() + 1)) {
    const key = cursor.toISOString().slice(0, 10)
    dailySales.push({ date: key, revenue: Math.round(dailyMap.get(key) || 0) })
  }
  const dailyVisits = []
  for (let cursor = new Date(range.start); cursor <= range.end; cursor.setUTCDate(cursor.getUTCDate() + 1)) {
    const key = cursor.toISOString().slice(0, 10)
    dailyVisits.push({ date: key, value: dailyVisitsMap.get(key) || 0 })
  }
  const monthSales = [...monthlyMap].sort(([a], [b]) => a.localeCompare(b)).map(([month, value]) => ({ month, revenue: Math.round(value) }))
  const monthlyProductViews = [...monthlyProductViewsMap]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, value]) => ({ month, value }))
  const productIds = new Set([
    ...productSales.keys(),
    ...countEvents(events, 'product_viewed').keys(),
    ...countEvents(events, 'product_liked').keys(),
    ...countEvents(events, 'wishlist_added').keys(),
    ...countEvents(events, 'cart_added').keys(),
    ...countAbandonedCartsByProduct(events).keys(),
  ])
  const productNames = new Map((await Product.find({ productId: { $in: [...productIds] } })
    .select('productId name')
    .lean()).map((product) => [product.productId, product.name]))
  const topEntries = (map, key, limit = 5) => [...map].sort((a, b) => b[1] - a[1]).slice(0, limit).map(([id, value]) => ({
    [key]: id,
    ...(key === 'productId' && productNames.has(id) ? { name: productNames.get(id) } : {}),
    value: Math.round(value),
  }))
  const customerById = new Map(customerSummaries.map((customer) => [customer.id, customer]))
  const engagementTypes = [
    ['Views', 'product_viewed'],
    ['Likes', 'product_liked'],
    ['Wishlist additions', 'wishlist_added'],
    ['Cart additions', 'cart_added'],
    ['Searches', 'product_searched'],
    ['Purchases', 'product_purchased'],
  ]
  const segments = customerSegments.map((segment) => ({
    ...segment,
    count: customerSummaries.filter((customer) => customer.segments.includes(segment.key)).length,
  }))

  return {
    range: { from: range.start.toISOString(), to: range.end.toISOString(), preset: range.key },
    cards: {
      revenue: Math.round(revenue),
      totalOrders,
      pendingOrders,
      totalProducts,
      totalCustomers,
      newCustomers,
      returningCustomers: countReturningCustomers(paidOrders, priorCustomerIds),
      productViews: countActivity(events, 'product_viewed'),
      websiteVisits: countActivity(events, 'site_visited'),
      productLikes: countActivity(events, 'product_liked'),
      wishlistAdditions: countActivity(events, 'wishlist_added'),
      cartAdditions: countActivity(events, 'cart_added'),
      averageOrderValue: paidOrders.length ? Math.round(revenue / paidOrders.length) : 0,
      conversionRate: visitors.size ? Number((trackedConversions / visitors.size * 100).toFixed(1)) : 0,
    },
    dailySales,
    dailyVisits,
    monthlySales: monthSales,
    monthlyProductViews,
    customerEngagement: engagementTypes.map(([activity, eventType]) => ({ activity, value: countActivity(events, eventType) })),
    revenueByCategory: topEntries(categoryRevenue, 'category'),
    bestSellingProducts: topEntries(productSales, 'productId'),
    bestSellingBrands: topEntries(brandSales, 'brand'),
    mostViewedProducts: topEntries(countEvents(events, 'product_viewed'), 'productId'),
    mostLikedProducts: topEntries(countEvents(events, 'product_liked'), 'productId'),
    mostWishlistedProducts: topEntries(countEvents(events, 'wishlist_added'), 'productId'),
    mostCartedProducts: topEntries(countEvents(events, 'cart_added'), 'productId'),
    mostAbandonedProducts: topEntries(countAbandonedCartsByProduct(events), 'productId'),
    abandonedCarts: countAbandonedCarts(events),
    recentActivity: buildActivityRows([...events]
      .sort((first, second) => new Date(second.occurredAt) - new Date(first.occurredAt))
      .slice(0, 25), customerById),
    segments,
  }
}

export async function getRecentActivity(limit = 30) {
  const events = await ActivityEvent.find({ occurredAt: { $gte: retentionCutoff() } })
    .select('customerId customerName customerEmail anonymousSessionId eventType productId productName category occurredAt')
    .sort({ occurredAt: -1 })
    .limit(limit)
    .lean()
  const fallbackCustomerIds = [...new Set(events
    .filter((event) => event.customerId && (!event.customerName || !event.customerEmail))
    .map((event) => String(event.customerId)))]
  const customers = fallbackCustomerIds.length
    ? await Customer.find({ _id: { $in: fallbackCustomerIds } }).select('name email').lean()
    : []
  const customersById = new Map(customers.map((customer) => [String(customer._id), customer]))
  return buildActivityRows(events, customersById)
}

function countEvents(events, eventType) {
  const counts = new Map()
  for (const event of events) {
    if (event.eventType !== eventType || !event.productId) continue
    counts.set(event.productId, (counts.get(event.productId) || 0) + 1)
  }
  return counts
}

function countAbandonedCartsByProduct(events) {
  const groups = new Map()
  events.forEach((event, index) => {
    if (event.eventType !== 'cart_abandoned' || !event.productId) return
    const productGroups = groups.get(event.productId) || new Set()
    productGroups.add(event.groupId || event._id || `legacy-${index}`)
    groups.set(event.productId, productGroups)
  })
  return new Map([...groups].map(([productId, productGroups]) => [productId, productGroups.size]))
}

export async function getProductPerformance(range) {
  const [events, orders, products] = await Promise.all([
    ActivityEvent.find({ occurredAt: { $gte: new Date(Math.max(range.start.getTime(), retentionCutoff().getTime())), $lte: range.end } })
      .select('eventType productId groupId')
      .lean(),
    ShopOrder.find({ paymentStatus: 'paid', paymentMethod: { $ne: 'demo_online' }, paidAt: { $gte: range.start, $lte: range.end } })
      .select('items total subtotal paymentMethod')
      .lean(),
    Product.find({}).select('productId name brand category sellingPrice originalPrice stock views likes wishlistAdditions cartAdditions').sort({ name: 1 }).lean(),
  ])
  const eventCounts = new Map()
  for (const event of events) {
    if (!event.productId) continue
    const counts = eventCounts.get(event.productId) || {}
    if (event.eventType === 'cart_abandoned') {
      counts.abandonedGroups ||= new Set()
      counts.abandonedGroups.add(event.groupId || event._id)
      counts.cart_abandoned = counts.abandonedGroups.size
    } else {
      counts[event.eventType] = (counts[event.eventType] || 0) + 1
    }
    eventCounts.set(event.productId, counts)
  }
  const sales = new Map()
  for (const order of orders) {
    const itemTotal = (order.items || []).reduce((sum, item) => sum + item.priceInRupees * item.quantity, 0)
    for (const item of order.items || []) {
      const current = sales.get(item.productId) || { purchases: 0, revenue: 0 }
      const lineValue = item.priceInRupees * item.quantity
      current.purchases += item.quantity
      current.revenue += itemTotal > 0 ? order.total * lineValue / itemTotal : 0
      sales.set(item.productId, current)
    }
  }

  return products.map((product) => {
    const counts = eventCounts.get(product.productId) || {}
    const sold = sales.get(product.productId) || { purchases: 0, revenue: 0 }
    const views = counts.product_viewed || 0
    const carts = counts.cart_added || 0
    const abandoned = counts.cart_abandoned || 0
    const conversionRate = views ? Number((sold.purchases / views * 100).toFixed(1)) : 0
    return {
      productId: product.productId,
      name: product.name,
      brand: product.brand,
      category: product.category,
      stock: product.stock,
      discountPercent: product.originalPrice > 0
        ? Math.max(0, Math.round((product.originalPrice - product.sellingPrice) / product.originalPrice * 100))
        : 0,
      catalogueViews: product.views,
      catalogueLikes: product.likes,
      views,
      clicks: counts.product_clicked || 0,
      likes: counts.product_liked || 0,
      wishlistAdditions: counts.wishlist_added || 0,
      cartAdditions: carts,
      purchases: sold.purchases,
      revenue: Math.round(sold.revenue),
      conversionRate,
      cartAbandonments: abandoned,
      insight: views >= 10 && conversionRate < 1
        ? 'High views with low purchases'
        : carts > sold.purchases && abandoned > 0
          ? 'Review cart friction or consider a consent-based reminder'
          : 'Performance is within observed activity',
    }
  })
}
