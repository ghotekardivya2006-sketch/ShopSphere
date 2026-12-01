export const colourProfiles = {
  headphones: ['black', 'silver'],
  sneakers: ['white', 'red'],
  lamp: ['cream', 'wood'],
  watch: ['silver', 'black'],
  camera: ['black', 'silver'],
  bag: ['tan', 'brown'],
  skincare: ['neutral'],
  speaker: ['black'],
  sunglasses: ['black', 'brown'],
  chair: ['cream', 'wood'],
  bottle: ['silver', 'blue'],
  serum: ['neutral'],
  'skin-tint': ['warm', 'neutral', 'cool'],
  'lip-colour': ['warm', 'neutral', 'cool', 'rose', 'berry', 'coral'],
  'haircare-set': ['all'],
  'hair-gloss': ['black', 'brown', 'auburn'],
}

const competitorMultipliers = [1.04, 1.09]

function clamp(value, minimum, maximum) {
  return Math.min(maximum, Math.max(minimum, value))
}

export function getCompetitorComparison(product) {
  const competitors = competitorMultipliers.map((multiplier, index) => ({
    seller: `Sample Market ${index + 1}`,
    price: Math.round(product.priceInRupees * multiplier),
  }))
  const average = Math.round(competitors.reduce((total, item) => total + item.price, 0) / competitors.length)
  const priceScore = clamp(50 + ((average - product.priceInRupees) / Math.max(average, 1)) * 200, 0, 100)
  const ratingScore = clamp((product.rating / 5) * 100, 0, 100)

  return {
    competitors,
    average,
    difference: average - product.priceInRupees,
    valueScore: Math.round(priceScore * 0.6 + ratingScore * 0.4),
  }
}

export function getCustomerSegment({ orders = [], activity = {}, budgetPreference = null }) {
  const paidOrders = orders.filter((order) => order.paymentStatus === 'paid' || order.status === 'paid')
  const preferredBudget = Number(budgetPreference || activity.budgetPreference || 0)
  const averageOrderValue = paidOrders.length
    ? paidOrders.reduce((total, order) => total + Number(order.total || 0), 0) / paidOrders.length
    : 0

  if (paidOrders.length >= 3) return { name: 'Frequent Shopper', offer: 'Priority picks and member rewards' }
  if ((preferredBudget > 0 && preferredBudget <= 5000) || (paidOrders.length > 0 && averageOrderValue <= 5000)) {
    return { name: 'Budget Shopper', offer: 'Great value picks within your budget' }
  }
  if (preferredBudget > 10000 || averageOrderValue >= 10000) {
    return { name: 'Premium Shopper', offer: 'Considered upgrades and premium picks' }
  }
  if (paidOrders.length > 0) return { name: 'Returning Customer', offer: 'A welcome-back offer may be available at checkout' }
  return { name: 'New Customer', offer: 'Popular picks to get you started' }
}

export function getPersonalizedRecommendations({ products = [], activity = {}, wishlist = [], orders = [], limit = 4 }) {
  const paidOrders = orders.filter((order) => order.paymentStatus === 'paid' || order.status === 'paid')
  const interests = [
    ...(activity.recentlyViewed || []),
    ...(wishlist || []),
    ...paidOrders.flatMap((order) => order.items || []),
  ]
  const categoryCounts = new Map()
  const brandCounts = new Map()

  const categoryPreferences = activity.categories || []
  categoryPreferences.forEach((category) => {
    categoryCounts.set(category, (categoryCounts.get(category) || 0) + 1)
  })

  interests.forEach((interest) => {
    const item = typeof interest === 'string'
      ? products.find((product) => product.id === interest)
      : interest
    if (!item) return
    if (item.category) categoryCounts.set(item.category, (categoryCounts.get(item.category) || 0) + 1)
    if (item.brand) brandCounts.set(item.brand, (brandCounts.get(item.brand) || 0) + 1)
  })

  const topCategory = [...categoryCounts].sort((a, b) => b[1] - a[1])[0]?.[0]
  const topBrand = [...brandCounts].sort((a, b) => b[1] - a[1])[0]?.[0]
  const budgetPreference = Number(activity.budgetPreference) || 0
  const recentlyViewed = new Set(activity.recentlyViewed || [])
  const purchased = new Set(paidOrders.flatMap((order) => (order.items || []).map((item) => item.productId || item.id)))

  return products
    .filter((product) => product.inStock && !recentlyViewed.has(product.id) && !purchased.has(product.id))
    .map((product) => {
      const score = (product.category === topCategory ? 3 : 0)
        + (product.brand === topBrand ? 1 : 0)
        + (budgetPreference > 0 && product.priceInRupees <= budgetPreference ? 2 : 0)
        + product.rating
        + product.discount / 20
      let reason = 'A sample catalogue pick you may want to explore.'
      if (product.category === topCategory) reason = `Recommended because you recently explored ${topCategory}.`
      else if (budgetPreference > 0 && product.priceInRupees <= budgetPreference) reason = `Fits your saved ₹${budgetPreference.toLocaleString('en-IN')} budget and has a ${product.rating}★ rating.`
      else if (product.brand === topBrand) reason = `A fresh pick from ${topBrand}, a brand in your activity.`
      else if (product.discount >= 30) reason = `A strong-value deal with ${product.discount}% off and a ${product.rating}★ rating.`
      return { product, reason, score }
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
}

export function findSmartProducts(criteria, products = []) {
  const budget = Number(criteria.budget)
  const requirements = String(criteria.requirements || '').trim().toLowerCase().split(/\s+/).filter(Boolean)

  return products.filter((product) => {
    const searchable = `${product.name} ${product.brand} ${product.category} ${(product.colours || []).join(' ')}`.toLowerCase()
    const hasBudget = Number.isFinite(budget) && budget > 0 && product.priceInRupees <= budget
    const matchesCategory = !criteria.category || product.category === criteria.category
    const matchesBrand = !criteria.brand || product.brand === criteria.brand
    const matchesRating = product.rating >= Number(criteria.rating || 0)
    const matchesColour = !criteria.colour || (product.colours || colourProfiles[product.id] || []).some((colour) => colour.toLowerCase() === criteria.colour.toLowerCase())
    const matchesRequirements = requirements.every((term) => searchable.includes(term))
    return hasBudget && matchesCategory && matchesBrand && matchesRating && matchesColour && matchesRequirements && product.inStock
  })
}

export function rankFinderResults(products, alternativeProducts = products) {
  const sortedByRating = [...products].sort((a, b) => b.rating - a.rating || b.reviews - a.reviews)
  const sortedByDiscount = [...products].sort((a, b) => b.discount - a.discount || b.rating - a.rating)
  const sortedByValue = [...products].sort((a, b) => getCompetitorComparison(b).valueScore - getCompetitorComparison(a).valueScore)
  const bestProduct = sortedByValue[0]
  const bestFit = [...products].sort((a, b) => (
    (b.rating * 12 + getCompetitorComparison(b).valueScore)
    - (a.rating * 12 + getCompetitorComparison(a).valueScore)
  ))[0]
  const bestBrand = alternativeProducts.some((product) => product.brand !== bestProduct?.brand)
    ? alternativeProducts.filter((product) => product.brand !== bestProduct?.brand).sort((a, b) => a.priceInRupees - b.priceInRupees)[0]
    : null

  const rankedResults = [
    bestFit && { label: 'Best fit within your budget', product: bestFit, reason: `Balances a ${bestFit.rating}★ rating with a ${getCompetitorComparison(bestFit).valueScore}/100 value score.` },
    bestProduct && { label: 'Best value for money', product: bestProduct, reason: `${getCompetitorComparison(bestProduct).valueScore}/100 value score blends rating and the sample market price comparison.` },
    sortedByRating[0] && { label: 'Highest rated', product: sortedByRating[0], reason: `Top customer rating at ${sortedByRating[0].rating}★.` },
    sortedByDiscount[0] && { label: 'Best discounted', product: sortedByDiscount[0], reason: `${sortedByDiscount[0].discount}% off its listed original price.` },
    bestBrand && { label: 'Alternative brand', product: bestBrand, reason: 'A different brand that meets your other filters and budget.' },
  ].filter(Boolean)

  const groupedResults = new Map()
  rankedResults.forEach((entry) => {
    const current = groupedResults.get(entry.product.id) || { product: entry.product, labels: [], reasons: [] }
    current.labels.push(entry.label)
    current.reasons.push(entry.reason)
    groupedResults.set(entry.product.id, current)
  })

  return [...groupedResults.values()].map(({ product, labels, reasons }) => ({
    product,
    labels,
    reason: [...new Set(reasons)].join(' '),
  }))
}

export function getStyleMatches({ undertone, hairColour, clothingColour, products = [] }) {
  return products.filter((product) => {
    if (!product.inStock) return false
    const colours = (product.colours || colourProfiles[product.id] || []).map((colour) => colour.toLowerCase())
    if (['Beauty', 'Beauty and Skincare'].includes(product.category) && undertone && !colours.includes(undertone) && !colours.includes('neutral') && !colours.includes('all')) {
      return false
    }
    if (product.styleGroup === 'hair' && hairColour && !colours.includes(hairColour) && !colours.includes('all')) {
      return false
    }
    if (product.category === 'Fashion' && clothingColour && !colours.includes(clothingColour)) {
      return false
    }
    return ['Beauty', 'Beauty and Skincare', 'Fashion', 'Accessories'].includes(product.category)
  })
}
