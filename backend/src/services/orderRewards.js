import { ActivityEvent } from '../models/ActivityEvent.js'
import { Customer } from '../models/Customer.js'
import { Product } from '../models/Product.js'
import { activityRetentionDays } from './adminAnalytics.js'

export async function awardVerifiedOrder(order) {
  const updated = await Customer.updateOne({
    _id: order.customerId,
    creditedOrderIds: { $ne: String(order._id) },
  }, {
    $inc: {
      loyaltyPoints: order.pointsEarned - order.pointsRedeemed,
      lifetimePoints: order.pointsEarned,
      reservedPoints: -order.pointsRedeemed,
    },
    $addToSet: {
      creditedOrderIds: String(order._id),
      redeemedOrderIds: String(order._id),
    },
  })
  if (!updated.modifiedCount) return

  await Customer.updateOne({ _id: order.customerId }, { $set: { lastActiveAt: order.paidAt || new Date() } })
  if (order.paymentMethod !== 'demo_online') {
    await Promise.all(order.items.map((item) => Product.updateOne(
      { productId: item.productId },
      { $inc: { purchases: item.quantity } },
    )))
  }
  const customer = await Customer.findById(order.customerId).select('name email analyticsConsent')
  if (!customer?.analyticsConsent || order.paymentMethod === 'demo_online') return
  try {
    await ActivityEvent.bulkWrite(order.items.map((item) => ({
      updateOne: {
        filter: { dedupeKey: `order-paid:${order._id}:${item.productId}` },
        update: {
          $setOnInsert: {
            customerId: order.customerId,
            customerName: customer.name,
            customerEmail: customer.email,
            eventType: 'product_purchased',
            productId: item.productId,
            productName: item.name,
            category: item.category,
            occurredAt: order.paidAt || new Date(),
            expiresAt: new Date(Date.now() + activityRetentionDays * 24 * 60 * 60 * 1000),
            dedupeKey: `order-paid:${order._id}:${item.productId}`,
          },
        },
        upsert: true,
      },
    })))
  } catch (error) {
    console.error('Verified order was saved, but its consented activity could not be recorded.', error)
  }
}
