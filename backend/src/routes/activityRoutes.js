import { Router } from 'express'
import { optionalAuth } from '../middleware/auth.js'
import { anonymousConsentCookieName } from './privacyRoutes.js'
import { ActivityEvent, activityEventTypes } from '../models/ActivityEvent.js'
import { Customer } from '../models/Customer.js'
import { activityRetentionDays } from '../services/adminAnalytics.js'
import jwt from 'jsonwebtoken'
import { config } from '../config/environment.js'
import { createHash } from 'node:crypto'
import { Product } from '../models/Product.js'

export const activityRouter = Router()

const clientEventTypes = activityEventTypes.filter((type) => !['product_purchased', 'order_placed', 'product_reviewed'].includes(type))
const productEventTypes = new Set(['product_viewed', 'product_clicked', 'product_liked', 'wishlist_added', 'wishlist_removed', 'cart_added', 'cart_removed', 'cart_abandoned'])
const sessionIdPattern = /^[\da-f]{8}-[\da-f]{4}-[1-8][\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i

function invalid(message) {
  const error = new Error(message)
  error.status = 400
  return error
}

async function validateEvent(input, identity, expiresAt) {
  if (!input || typeof input !== 'object' || !clientEventTypes.includes(input.eventType)) {
    throw invalid('Choose a supported activity event.')
  }
  const productId = typeof input.productId === 'string' ? input.productId : ''
  const product = productId
    ? await Product.findOne({ productId, status: 'active' }).select('name brand category').lean()
    : null
  if (productEventTypes.has(input.eventType) && !product) {
    throw invalid('Choose a valid product for this activity event.')
  }
  if (productId && !product) throw invalid('Choose a valid product.')

  let category = product?.category || ''
  if (input.eventType === 'category_viewed') {
    if (typeof input.category !== 'string' || !await Product.exists({ category: input.category, status: 'active' })) {
      throw invalid('Choose a valid product category.')
    }
    category = input.category
  }
  let searchQuery = ''
  if (input.eventType === 'product_searched') {
    searchQuery = typeof input.searchQuery === 'string' ? input.searchQuery.trim().slice(0, 100) : ''
    if (!searchQuery) throw invalid('Search activity must include a search term.')
  }
  const groupId = typeof input.groupId === 'string' ? input.groupId : ''
  if (input.eventType === 'cart_abandoned' && !sessionIdPattern.test(groupId)) {
    throw invalid('Cart abandonment events must include a valid event group ID.')
  }
  if (input.eventType !== 'cart_abandoned' && groupId) {
    throw invalid('Event group IDs are only supported for cart abandonment.')
  }
  const page = typeof input.page === 'string' ? input.page : ''
  if (page && (!page.startsWith('/') || page.startsWith('//') || page.length > 240 || /[?#]/.test(page))) {
    throw invalid('Provide a local page path without query parameters.')
  }

  const occurredAt = new Date()
  const identityKey = identity.customerId
    ? `customer:${identity.customerId}`
    : `anonymous:${identity.anonymousSessionId}`
  const duplicateBucket = Math.floor(occurredAt.getTime() / 60000)
  const dedupeSource = [identityKey, input.eventType, productId, category, page, searchQuery, groupId, duplicateBucket].join(':')
  const dedupeKey = `activity:${createHash('sha256').update(dedupeSource).digest('hex').slice(0, 32)}`

  return {
    ...identity,
    eventType: input.eventType,
    productId,
    productName: product?.name || '',
    brand: product?.brand || '',
    category,
    page,
    searchQuery,
    groupId,
    occurredAt,
    expiresAt,
    dedupeKey,
  }
}

activityRouter.post('/events', optionalAuth, async (request, response, next) => {
  try {
    const inputs = Array.isArray(request.body?.events) ? request.body.events : [request.body]
    if (inputs.length < 1 || inputs.length > 25) throw invalid('Send between 1 and 25 activity events.')
    const sessionId = request.body?.sessionId
    if (!request.customerId && !sessionIdPattern.test(sessionId || '')) {
      throw invalid('A valid anonymous session ID is required.')
    }

    let customer = null
    if (request.customerId) {
      customer = await Customer.findById(request.customerId).select('name email role analyticsConsent')
      if (!customer) return response.status(401).json({ error: 'Your account no longer exists.' })
      if (customer.role === 'admin') return response.status(403).json({ error: 'Administrator browsing is not recorded.' })
    }

    if (customer?.analyticsConsent !== true) {
      try {
        const consent = jwt.verify(request.cookies?.[anonymousConsentCookieName], config.jwtSecret)
        if (consent?.purpose !== 'anonymous-analytics-consent' || consent.sessionId !== sessionId) {
          return response.status(403).json({ error: 'Anonymous activity requires browser analytics consent.' })
        }
      } catch {
        return response.status(403).json({ error: 'Anonymous activity requires browser analytics consent.' })
      }
    }

    const identity = customer?.analyticsConsent === true
      ? { customerId: customer._id, customerName: customer.name, customerEmail: customer.email }
      : { anonymousSessionId: sessionId }
    const expiresAt = new Date(Date.now() + activityRetentionDays * 24 * 60 * 60 * 1000)
    const events = await Promise.all(inputs.map((input) => validateEvent(input, identity, expiresAt)))
    const writeResult = await ActivityEvent.bulkWrite(events.map((event) => ({
      updateOne: {
        filter: { dedupeKey: event.dedupeKey },
        update: { $setOnInsert: event },
        upsert: true,
      },
    })), { ordered: true })
    const newProductMetrics = []
    for (const index of Object.values(writeResult.upsertedIds || {})) {
      const event = events[index]
      const metric = {
        product_viewed: 'views',
        product_liked: 'likes',
        wishlist_added: 'wishlistAdditions',
        cart_added: 'cartAdditions',
      }[event?.eventType]
      if (metric && event.productId) newProductMetrics.push({ productId: event.productId, metric })
    }
    if (newProductMetrics.length) {
      await Product.bulkWrite(newProductMetrics.map(({ productId, metric }) => ({
        updateOne: { filter: { productId }, update: { $inc: { [metric]: 1 } } },
      })))
    }
    return response.status(202).json({ recorded: events.length, identity: customer?.analyticsConsent ? 'account' : 'anonymous' })
  } catch (error) {
    return next(error)
  }
})
