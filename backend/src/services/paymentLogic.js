export function resolveDemoPaymentOutcome(currentStatus, outcome) {
  if (!['success', 'failure'].includes(outcome)) throw new Error('Choose a simulated success or failure outcome.')
  if (currentStatus !== 'created') throw new Error('Only orders awaiting demo payment can be completed.')
  return outcome === 'success' ? 'paid' : 'failed'
}

export function calculateOrderQuote(items, couponPercent = 0, pointsRedeemed = 0) {
  if (!Array.isArray(items) || items.length === 0) throw new Error('At least one product is required.')
  if (!Number.isInteger(couponPercent) || couponPercent < 0 || couponPercent > 50) throw new Error('Coupon percentage is invalid.')
  if (!Number.isInteger(pointsRedeemed) || pointsRedeemed < 0) throw new Error('Points redemption must be a non-negative whole number.')

  const subtotal = items.reduce((total, item) => total + item.priceInRupees * item.quantity, 0)
  const originalSubtotal = items.reduce((total, item) => total + item.originalPriceInRupees * item.quantity, 0)
  const productDiscount = Math.max(0, originalSubtotal - subtotal)
  const couponDiscount = Math.round(subtotal * couponPercent / 100)
  if (pointsRedeemed > subtotal - couponDiscount) throw new Error('Points cannot reduce an order below zero.')

  const total = subtotal - couponDiscount - pointsRedeemed
  return {
    subtotal,
    originalSubtotal,
    productDiscount,
    discount: productDiscount + couponDiscount + pointsRedeemed,
    couponDiscount,
    deliveryCharges: 0,
    pointsRedeemed,
    total,
    amountInPaise: total * 100,
    pointsEarned: Math.floor(total / 100),
  }
}
