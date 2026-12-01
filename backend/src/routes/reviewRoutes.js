import { Router } from 'express'
import { requireAuth } from '../middleware/auth.js'
import { ActivityEvent } from '../models/ActivityEvent.js'
import { Customer } from '../models/Customer.js'
import { ProductReview } from '../models/ProductReview.js'
import { ShopOrder } from '../models/ShopOrder.js'
import { activityRetentionDays } from '../services/adminAnalytics.js'
import { Product } from '../models/Product.js'

export const reviewRouter = Router()

function invalid(message, status = 400) {
  const error = new Error(message)
  error.status = status
  return error
}

function publicReview(review) {
  const firstName = review.customerName.trim().split(/\s+/)[0]
  return {
    id: String(review._id),
    customerName: firstName || 'ShopSphere customer',
    rating: review.rating,
    title: review.title,
    comment: review.comment,
    createdAt: review.createdAt,
  }
}

reviewRouter.get('/product/:productId', async (request, response, next) => {
  try {
    if (!await Product.exists({ productId: request.params.productId, status: 'active' })) throw invalid('Product was not found.', 404)
    const [reviews, count, average] = await Promise.all([
      ProductReview.find({ productId: request.params.productId })
      .select('customerName rating title comment createdAt')
      .sort({ createdAt: -1 })
      .limit(100)
      .lean(),
      ProductReview.countDocuments({ productId: request.params.productId }),
      ProductReview.aggregate([
        { $match: { productId: request.params.productId } },
        { $group: { _id: null, averageRating: { $avg: '$rating' } } },
      ]),
    ])
    const averageRating = average.length
      ? Number(average[0].averageRating.toFixed(1))
      : null
    return response.json({ reviews: reviews.map(publicReview), count, averageRating })
  } catch (error) {
    return next(error)
  }
})

reviewRouter.post('/', requireAuth, async (request, response, next) => {
  try {
    const { productId, rating, title, comment } = request.body || {}
    if (typeof productId !== 'string' || !await Product.exists({ productId, status: 'active' })) throw invalid('Choose a valid product.')
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) throw invalid('Rating must be a whole number from 1 to 5.')
    if (typeof title !== 'string' || title.trim().length < 3 || title.trim().length > 120) {
      throw invalid('Review title must be between 3 and 120 characters.')
    }
    if (typeof comment !== 'string' || comment.trim().length < 5 || comment.trim().length > 2000) {
      throw invalid('Review must be between 5 and 2,000 characters.')
    }

    const [customer, verifiedPurchase] = await Promise.all([
      Customer.findById(request.customerId).select('name email analyticsConsent role'),
      ShopOrder.exists({
        customerId: request.customerId,
        paymentStatus: 'paid',
        paymentMethod: { $ne: 'demo_online' },
        'items.productId': productId,
      }),
    ])
    if (!customer) throw invalid('Customer account no longer exists.', 401)
    if (customer.role === 'admin') throw invalid('Administrator accounts cannot submit customer reviews.', 403)
    if (!verifiedPurchase) throw invalid('A verified purchase is required before reviewing this product.', 403)

    const review = await ProductReview.findOneAndUpdate(
      { customerId: customer._id, productId },
      {
        $set: {
          customerName: customer.name,
          rating,
          title: title.trim(),
          comment: comment.trim(),
        },
      },
      { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true },
    )
    const aggregate = await ProductReview.aggregate([
      { $match: { productId } },
      { $group: { _id: null, count: { $sum: 1 }, averageRating: { $avg: '$rating' } } },
    ])
    if (aggregate[0]) {
      await Product.updateOne({ productId }, {
        $set: { rating: Number(aggregate[0].averageRating.toFixed(2)), reviewCount: aggregate[0].count },
      })
    }
    if (customer.analyticsConsent) {
      const occurredAt = new Date()
      try {
        await ActivityEvent.updateOne(
          { dedupeKey: `review:${review._id}` },
          { $setOnInsert: {
            customerId: customer._id,
            customerName: customer.name,
            customerEmail: customer.email,
            eventType: 'product_reviewed',
            productId,
            productName: (await Product.findOne({ productId }).select('name').lean())?.name || '',
            category: (await Product.findOne({ productId }).select('category').lean())?.category || '',
            occurredAt,
            expiresAt: new Date(occurredAt.getTime() + activityRetentionDays * 24 * 60 * 60 * 1000),
            dedupeKey: `review:${review._id}`,
          } },
          { upsert: true },
        )
      } catch (error) {
        console.error('Customer review was saved, but its consented activity event could not be recorded.', error)
      }
    }
    return response.status(201).json({ review: publicReview(review) })
  } catch (error) {
    return next(error)
  }
})
