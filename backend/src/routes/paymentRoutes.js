import { randomUUID } from 'node:crypto'
import { Router } from 'express'
import { requireAuth } from '../middleware/auth.js'
import { ActivityEvent } from '../models/ActivityEvent.js'
import { Customer } from '../models/Customer.js'
import { MarketingCampaign } from '../models/MarketingCampaign.js'
import { Product } from '../models/Product.js'
import { ShopOrder } from '../models/ShopOrder.js'
import { getCustomerSegments } from '../services/adminAnalytics.js'
import { calculateOrderQuote } from '../services/paymentLogic.js'
import { resolveOrderCustomerSnapshot } from '../services/orderSnapshot.js'
import { awardVerifiedOrder } from '../services/orderRewards.js'

export const paymentRouter = Router()
const paymentMethods = new Set(['demo_online', 'cod'])

function requestError(message, status = 400) {
  const error = new Error(message)
  error.status = status
  return error
}

function orderResponse(order) {
  return {
    id: String(order._id),
    paymentMethod: order.paymentMethod,
    paymentStatus: order.paymentStatus,
    orderStatus: order.orderStatus,
    total: order.total,
    demoTransactionId: order.demoTransactionId || '',
  }
}

async function buildOrderItems(requestItems) {
  if (!Array.isArray(requestItems) || requestItems.length === 0 || requestItems.length > 10) {
    throw requestError('Your cart must contain between 1 and 10 product lines.')
  }
  const productIds = requestItems.map((item) => item?.productId)
  if (productIds.some((id) => typeof id !== 'string') || new Set(productIds).size !== productIds.length) {
    throw requestError('Choose unique valid products for your cart.')
  }
  const products = await Product.find({ productId: { $in: productIds }, status: 'active' }).lean()
  const productsById = new Map(products.map((product) => [product.productId, product]))
  return requestItems.map((item) => {
    const product = productsById.get(item.productId)
    if (!product || product.stock < 1) throw requestError('A selected product is unavailable.')
    if (!Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 10) {
      throw requestError('Product quantity must be between 1 and 10.')
    }
    return {
      productId: product.productId,
      name: product.name,
      brand: product.brand,
      category: product.category,
      image: product.images[0],
      quantity: item.quantity,
      priceInRupees: product.sellingPrice,
      originalPriceInRupees: product.originalPrice,
    }
  })
}

async function reserveInventory(items) {
  const reserved = []
  for (const item of items) {
    const result = await Product.findOneAndUpdate(
      { productId: item.productId, status: 'active', stock: { $gte: item.quantity } },
      { $inc: { stock: -item.quantity } },
      { new: true },
    )
    if (!result) {
      await Promise.all(reserved.map(({ productId, quantity }) => Product.updateOne(
        { productId },
        { $inc: { stock: quantity } },
      )))
      throw requestError(`There is not enough stock for ${item.name}.`, 409)
    }
    reserved.push({ productId: item.productId, quantity: item.quantity })
  }
  return reserved
}

async function restoreInventory(items) {
  await Promise.all(items.map(({ productId, quantity }) => Product.updateOne(
    { productId },
    { $inc: { stock: quantity } },
  )))
}

async function getCouponPercent(code, customer) {
  const normalizedCode = String(code || '').trim().toUpperCase()
  if (!normalizedCode) return { code: '', percentage: 0 }
  const now = new Date()
  const campaign = await MarketingCampaign.findOne({
    couponCode: normalizedCode,
    status: 'active',
    startsAt: { $lte: now },
    $or: [{ endsAt: null }, { endsAt: { $gt: now } }],
    $and: [{
      $or: [
        { usageLimit: null },
        { usageLimit: { $exists: false } },
        { $expr: { $lt: ['$usageCount', '$usageLimit'] } },
      ],
    }],
  }).select('targetSegment discountPercent')
  if (campaign) {
    if (campaign.targetSegment !== 'all') {
      const segments = await getCustomerSegments(customer._id)
      if (!segments.includes(campaign.targetSegment)) throw requestError('This coupon is not available for your customer segment.')
    }
    return { code: normalizedCode, percentage: campaign.discountPercent, campaignId: campaign._id }
  }
  throw requestError('This coupon is expired, exhausted, inactive, or unavailable for this account.')
}

async function reserveCampaignUse(campaignId) {
  if (!campaignId) return true
  const now = new Date()
  const campaign = await MarketingCampaign.findOneAndUpdate({
    _id: campaignId,
    status: 'active',
    startsAt: { $lte: now },
    $and: [
      { $or: [{ endsAt: null }, { endsAt: { $gt: now } }] },
      { $or: [{ usageLimit: null }, { usageLimit: { $exists: false } }, { $expr: { $lt: ['$usageCount', '$usageLimit'] } }] },
    ],
  }, { $inc: { usageCount: 1 } }, { new: true })
  return Boolean(campaign)
}

async function releaseCampaignUse(campaignId) {
  if (campaignId) await MarketingCampaign.updateOne({ _id: campaignId, usageCount: { $gt: 0 } }, { $inc: { usageCount: -1 } })
}

async function reservePoints(customerId, points) {
  if (points === 0) return true
  const updated = await Customer.findOneAndUpdate({
    _id: customerId,
    $expr: { $gte: [{ $subtract: ['$loyaltyPoints', '$reservedPoints'] }, points] },
  }, { $inc: { reservedPoints: points } }, { new: true })
  return Boolean(updated)
}

async function releasePoints(customerId, points) {
  if (points > 0) {
    await Customer.updateOne({ _id: customerId, reservedPoints: { $gte: points } }, { $inc: { reservedPoints: -points } })
  }
}

paymentRouter.post('/order', requireAuth, async (request, response, next) => {
  let reservedPoints = 0
  let reservedInventory = []
  let reservedCampaignId = null
  let orderWriteAttempted = false
  try {
    const customer = await Customer.findById(request.customerId)
    if (!customer) throw requestError('Customer account no longer exists.', 401)
    const idempotencyKey = request.get('Idempotency-Key')
    if (typeof idempotencyKey !== 'string' || !/^[\da-f-]{36}$/i.test(idempotencyKey)) {
      throw requestError('A valid checkout idempotency key is required.')
    }

    const existing = await ShopOrder.findOne({ customerId: customer._id, idempotencyKey })
    if (existing) return response.json({ order: orderResponse(existing), replayed: true })

    const paymentMethod = request.body?.paymentMethod
    if (!paymentMethods.has(paymentMethod)) throw requestError('Choose demo online payment or cash on delivery.')
    const items = await buildOrderItems(request.body.items)
    const coupon = await getCouponPercent(request.body.couponCode, customer)
    const pointsRequested = request.body.pointsRedeemed ?? 0
    if (!Number.isInteger(pointsRequested) || pointsRequested < 0) {
      throw requestError('Points redemption must be a non-negative whole number.')
    }
    if (paymentMethod === 'cod' && pointsRequested > 0) {
      throw requestError('Rewards points can only be redeemed on a successful demo online payment.')
    }

    const quote = calculateOrderQuote(items, coupon.percentage, pointsRequested)
    if (quote.total < 1) throw requestError('Keep at least ₹1 payable after discounts.')
    if (pointsRequested > customer.loyaltyPoints - customer.reservedPoints) {
      throw requestError('There are not enough available points for this order.')
    }
    if (!await reservePoints(customer._id, pointsRequested)) {
      throw requestError('Your available points changed. Refresh your rewards balance and try again.', 409)
    }
    reservedPoints = pointsRequested
    reservedInventory = await reserveInventory(items)
    if (coupon.campaignId) {
      if (!await reserveCampaignUse(coupon.campaignId)) throw requestError('This offer just reached its usage limit. Please remove the coupon and try again.', 409)
      reservedCampaignId = coupon.campaignId
    }

    const customerSnapshot = resolveOrderCustomerSnapshot(customer, request.body.customer)
    customer.phone = customerSnapshot.phone
    customer.address = customerSnapshot.address
    customer.lastActiveAt = new Date()
    await customer.save()

    orderWriteAttempted = true
    const order = await ShopOrder.create({
      customerId: customer._id,
      idempotencyKey,
      paymentMethod,
      paymentStatus: paymentMethod === 'cod' ? 'pending' : 'created',
      orderStatus: 'Placed',
      customer: customerSnapshot,
      items,
      ...quote,
      couponCode: coupon.code,
      couponCampaignId: coupon.campaignId || null,
      paidAt: null,
    })
    console.info('ShopSphere order stored in MongoDB.', {
      database: ShopOrder.db.name,
      collection: ShopOrder.collection.name,
    })
    reservedPoints = 0
    reservedInventory = []
    reservedCampaignId = null
    if (paymentMethod === 'cod') {
      return response.status(201).json({ order: orderResponse(order), message: 'Order placed. Payment is due on delivery.' })
    }
    return response.status(201).json({
      order: orderResponse(order),
      message: 'Demo payment created. No money has been charged.',
    })
  } catch (error) {
    if (orderWriteAttempted) {
      console.error('ShopSphere order write failed.', {
        errorName: error.name,
        errorCode: typeof error.code === 'number' ? error.code : undefined,
      })
    }
    if (reservedPoints) await releasePoints(request.customerId, reservedPoints)
    if (reservedInventory.length) await restoreInventory(reservedInventory)
    if (reservedCampaignId) await releaseCampaignUse(reservedCampaignId)
    if (error.code === 11000) {
      const existing = await ShopOrder.findOne({ customerId: request.customerId, idempotencyKey: request.get('Idempotency-Key') })
      if (existing) return response.json({ order: orderResponse(existing), replayed: true })
    }
    return next(error)
  }
})

paymentRouter.post('/:orderId/demo-result', requireAuth, async (request, response, next) => {
  try {
    const outcome = request.body?.outcome
    if (!['success', 'failure'].includes(outcome)) throw requestError('Choose a simulated success or failure outcome.')
    const order = await ShopOrder.findOne({ _id: request.params.orderId, customerId: request.customerId })
    if (!order) throw requestError('Order was not found.', 404)
    if (order.paymentMethod !== 'demo_online') throw requestError('This order does not use demo online payment.', 409)

    if (order.paymentStatus === 'paid') {
      if (outcome === 'success') {
        await awardVerifiedOrder(order)
        return response.json({ order: orderResponse(order), replayed: true })
      }
      throw requestError('A completed demo payment cannot be changed to failed.', 409)
    }
    if (order.paymentStatus === 'failed') {
      if (outcome === 'failure') return response.json({ order: orderResponse(order), replayed: true })
      throw requestError('A failed demo payment cannot be changed to successful. Start a new checkout.', 409)
    }
    if (order.paymentStatus !== 'created') throw requestError('This order is not awaiting a demo payment.', 409)

    if (outcome === 'failure') {
      const failedOrder = await ShopOrder.findOneAndUpdate({
        _id: order._id,
        paymentStatus: 'created',
        inventoryReserved: true,
      }, {
        $set: { paymentStatus: 'failed', inventoryReserved: false, failureReason: 'Demo payment was simulated as failed.' },
      }, { new: true })
      if (failedOrder) {
        await restoreInventory(failedOrder.items)
        if (failedOrder.couponCampaignId) await releaseCampaignUse(failedOrder.couponCampaignId)
        await releasePoints(order.customerId, order.pointsRedeemed)
        return response.json({ order: orderResponse(failedOrder), message: 'Demo payment failed. No money was transferred.' })
      }
      const currentOrder = await ShopOrder.findById(order._id)
      if (currentOrder?.paymentStatus === 'failed') return response.json({ order: orderResponse(currentOrder), replayed: true })
      throw requestError('The demo payment state changed. Reload your order and try again.', 409)
    }

    const transactionId = `DEMO-${randomUUID().replaceAll('-', '').slice(0, 20).toUpperCase()}`
    const paidOrder = await ShopOrder.findOneAndUpdate({
      _id: order._id,
      paymentStatus: 'created',
    }, {
      $set: {
        paymentStatus: 'paid',
        demoTransactionId: transactionId,
        paidAt: new Date(),
        failureReason: '',
      },
    }, { new: true })
    const finalOrder = paidOrder || await ShopOrder.findById(order._id)
    if (finalOrder.paymentStatus !== 'paid') throw requestError('The demo payment state changed. Reload your order and try again.', 409)
    if (finalOrder.paymentStatus === 'paid') await awardVerifiedOrder(finalOrder)
    return response.json({
      order: orderResponse(finalOrder),
      message: 'Simulated payment successful. No real money was transferred.',
    })
  } catch (error) {
    return next(error)
  }
})
