export function calculateCartTotals(items) {
  return items.reduce((totals, item) => {
    const quantity = Number(item.quantity) || 0
    const sellingPrice = Number(item.priceInRupees) || 0
    const originalPrice = Number(item.originalPriceInRupees) || sellingPrice

    totals.subtotal += sellingPrice * quantity
    totals.originalSubtotal += originalPrice * quantity
    totals.productDiscount += Math.max(0, originalPrice - sellingPrice) * quantity
    return totals
  }, { subtotal: 0, originalSubtotal: 0, productDiscount: 0 })
}

export function formatRupees(amount) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount)
}
