import { Router } from 'express'
import bcrypt from 'bcryptjs'
import { ActivityEvent } from '../models/ActivityEvent.js'
import { Customer } from '../models/Customer.js'
import { Product } from '../models/Product.js'
import { createSessionCookieOptions, requireAuth, sessionCookieName, setSessionCookie } from '../middleware/auth.js'

export const authRouter = Router()

function publicCustomer(customer) {
  return {
    id: String(customer._id),
    name: customer.name,
    email: customer.email,
    role: customer.role || 'customer',
    phone: customer.phone || '',
    address: customer.address || '',
    accountStatus: customer.accountStatus || 'active',
    createdAt: customer.createdAt,
    lastLoginAt: customer.lastLoginAt || null,
  }
}

authRouter.post('/register', async (request, response, next) => {
  try {
    const name = typeof request.body?.name === 'string' ? request.body.name.trim() : ''
    const email = typeof request.body?.email === 'string' ? request.body.email.trim().toLowerCase() : ''
    const password = typeof request.body?.password === 'string' ? request.body.password : ''

    if (name.length < 2 || name.length > 100 || email.length > 254
        || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
        || password.length < 10 || password.length > 128) {
      return response.status(400).json({ error: 'Enter a name, valid email, and password between 10 and 128 characters.' })
    }

    const escapedEmail = email.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const existingAccount = await Customer.exists({ email })
      || await Customer.exists({ email: new RegExp(`^${escapedEmail}$`, 'i') })
    if (existingAccount) {
      return response.status(409).json({ error: 'An account with this email already exists.' })
    }

    const passwordHash = await bcrypt.hash(password, 12)
    const now = new Date()
    const customer = await Customer.create({ name, email, passwordHash, lastActiveAt: now, lastLoginAt: now })
    setSessionCookie(response, customer._id)
    return response.status(201).json({ customer: publicCustomer(customer), message: 'Your ShopSphere account has been created.' })
  } catch (error) {
    if (error.code === 11000) return response.status(409).json({ error: 'An account with this email already exists.' })
    return next(error)
  }
})

authRouter.post('/login', async (request, response, next) => {
  try {
    const email = typeof request.body?.email === 'string' ? request.body.email.trim().toLowerCase() : ''
    const password = typeof request.body?.password === 'string' ? request.body.password : ''
    if (email.length > 254 || password.length > 128 || !email) {
      return response.status(401).json({ error: 'Email or password is incorrect.' })
    }
    const escapedEmail = email.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    let customer = await Customer.findOne({ email }).select('+passwordHash')
    if (!customer) {
      customer = await Customer.findOne({ email: new RegExp(`^${escapedEmail}$`, 'i') }).select('+passwordHash')
    }

    if (!customer || !(await bcrypt.compare(password, customer.passwordHash))) {
      return response.status(401).json({ error: 'Email or password is incorrect.' })
    }
    if (customer.accountStatus === 'suspended') {
      return response.status(403).json({ error: 'This account is currently unavailable. Contact ShopSphere support.' })
    }

    const now = new Date()
    customer.lastActiveAt = now
    customer.lastLoginAt = now
    if (customer.email !== email) customer.email = email
    await customer.save()
    setSessionCookie(response, customer._id)
    return response.json({ customer: publicCustomer(customer) })
  } catch (error) {
    return next(error)
  }
})

authRouter.post('/logout', (_request, response) => {
  const cookieOptions = createSessionCookieOptions()
  delete cookieOptions.maxAge
  response.clearCookie(sessionCookieName, cookieOptions)
  return response.status(204).end()
})

authRouter.get('/me', requireAuth, async (request, response, next) => {
  try {
    const customer = await Customer.findById(request.customerId).select('name email role phone address accountStatus createdAt lastLoginAt')
    if (!customer) return response.status(401).json({ error: 'Customer account no longer exists.' })
    if (customer.accountStatus === 'suspended') return response.status(403).json({ error: 'This account is currently unavailable. Contact ShopSphere support.' })
    return response.json({ customer: publicCustomer(customer) })
  } catch (error) {
    return next(error)
  }
})

authRouter.get('/profile', requireAuth, async (request, response, next) => {
  try {
    const customer = await Customer.findById(request.customerId)
      .select('name email phone address accountStatus createdAt lastLoginAt')
      .lean()
    if (!customer) return response.status(404).json({ error: 'Customer account was not found.' })
    if (customer.accountStatus === 'suspended') return response.status(403).json({ error: 'This account is currently unavailable. Contact ShopSphere support.' })
    return response.json({ profile: publicCustomer(customer) })
  } catch (error) {
    return next(error)
  }
})

authRouter.patch('/profile', requireAuth, async (request, response, next) => {
  try {
    const body = request.body || {}
    const allowedFields = new Set(['name', 'phone', 'address'])
    if (Object.keys(body).some((key) => !allowedFields.has(key))) {
      return response.status(400).json({ error: 'Only name, phone, and delivery address can be updated here.' })
    }
    const updates = {}
    if (Object.hasOwn(body, 'name')) {
      if (typeof body.name !== 'string' || body.name.trim().length < 2 || body.name.trim().length > 100) {
        return response.status(400).json({ error: 'Name must be between 2 and 100 characters.' })
      }
      updates.name = body.name.trim()
    }
    if (Object.hasOwn(body, 'phone')) {
      if (typeof body.phone !== 'string' || (body.phone.trim() && (body.phone.trim().length < 8 || body.phone.trim().length > 18 || !/^[+()\d -]+$/.test(body.phone.trim())))) {
        return response.status(400).json({ error: 'Enter a valid phone number or leave it blank.' })
      }
      updates.phone = body.phone.trim()
    }
    if (Object.hasOwn(body, 'address')) {
      if (typeof body.address !== 'string' || (body.address.trim() && (body.address.trim().length < 8 || body.address.trim().length > 500))) {
        return response.status(400).json({ error: 'Delivery address must be blank or between 8 and 500 characters.' })
      }
      updates.address = body.address.trim()
    }
    if (Object.keys(updates).length === 0) return response.status(400).json({ error: 'Provide at least one profile field to update.' })
    updates.lastActiveAt = new Date()

    const customer = await Customer.findOneAndUpdate(
      { _id: request.customerId, accountStatus: { $ne: 'suspended' } },
      { $set: updates },
      { new: true, runValidators: true },
    ).select('name email role phone address accountStatus createdAt lastLoginAt')
    if (!customer) return response.status(404).json({ error: 'Customer account was not found or is unavailable.' })
    return response.json({ profile: publicCustomer(customer), message: 'Your profile has been updated.' })
  } catch (error) {
    return next(error)
  }
})

authRouter.post('/change-password', requireAuth, async (request, response, next) => {
  try {
    const currentPassword = typeof request.body?.currentPassword === 'string' ? request.body.currentPassword : ''
    const newPassword = typeof request.body?.newPassword === 'string' ? request.body.newPassword : ''
    if (newPassword.length < 10 || newPassword.length > 128) {
      return response.status(400).json({ error: 'New password must be between 10 and 128 characters.' })
    }
    const customer = await Customer.findById(request.customerId).select('+passwordHash accountStatus')
    if (!customer) return response.status(404).json({ error: 'Customer account was not found.' })
    if (customer.accountStatus === 'suspended') return response.status(403).json({ error: 'This account is currently unavailable. Contact ShopSphere support.' })
    if (!await bcrypt.compare(currentPassword, customer.passwordHash)) {
      return response.status(401).json({ error: 'Current password is incorrect.' })
    }
    customer.passwordHash = await bcrypt.hash(newPassword, 12)
    customer.lastActiveAt = new Date()
    await customer.save()
    return response.json({ message: 'Your password has been changed.' })
  } catch (error) {
    return next(error)
  }
})

async function isValidProductIds(value, limit) {
  if (!Array.isArray(value) || value.length > limit
      || !value.every((productId) => typeof productId === 'string')) return false
  if (value.length === 0) return true
  return await Product.countDocuments({ productId: { $in: value }, status: 'active' }) === value.length
}

authRouter.get('/store-state', requireAuth, async (request, response, next) => {
  try {
    const customer = await Customer.findById(request.customerId).select('savedCart savedWishlist recentlyViewedProductIds accountStatus').lean()
    if (!customer) return response.status(404).json({ error: 'Customer account was not found.' })
    if (customer.accountStatus === 'suspended') return response.status(403).json({ error: 'This account is currently unavailable. Contact ShopSphere support.' })
    return response.json({
      cart: customer.savedCart || [],
      wishlist: customer.savedWishlist || [],
      recentlyViewed: customer.recentlyViewedProductIds || [],
    })
  } catch (error) {
    return next(error)
  }
})

authRouter.put('/store-state', requireAuth, async (request, response, next) => {
  try {
    const body = request.body || {}
    if (Object.keys(body).some((key) => !['cart', 'wishlist', 'recentlyViewed'].includes(key))) {
      return response.status(400).json({ error: 'Only cart, wishlist, and recently viewed products may be saved.' })
    }
    const cart = body.cart
    const wishlist = body.wishlist
    const recentlyViewed = body.recentlyViewed
    if (!Array.isArray(cart) || cart.length > 50
        || cart.some((item) => !item || typeof item.productId !== 'string'
          || !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 10)
        || new Set(cart.map((item) => item.productId)).size !== cart.length) {
      return response.status(400).json({ error: 'Cart must contain valid, unique catalogue products with quantities from 1 to 10.' })
    }
    if (!await isValidProductIds(cart.map((item) => item.productId), 50)) {
      return response.status(400).json({ error: 'Cart must contain active catalogue products.' })
    }
    if (!await isValidProductIds(wishlist, 100) || new Set(wishlist).size !== wishlist.length) {
      return response.status(400).json({ error: 'Wishlist must contain unique catalogue product IDs.' })
    }
    if (!await isValidProductIds(recentlyViewed, 16) || new Set(recentlyViewed).size !== recentlyViewed.length) {
      return response.status(400).json({ error: 'Recently viewed must contain unique catalogue product IDs.' })
    }

    const customer = await Customer.findOneAndUpdate(
      { _id: request.customerId, accountStatus: { $ne: 'suspended' } },
      { $set: { savedCart: cart, savedWishlist: wishlist, recentlyViewedProductIds: recentlyViewed, lastActiveAt: new Date() } },
      { new: true, runValidators: true },
    ).select('savedCart savedWishlist recentlyViewedProductIds')
    if (!customer) return response.status(404).json({ error: 'Customer account was not found or is unavailable.' })
    return response.json({
      cart: customer.savedCart,
      wishlist: customer.savedWishlist,
      recentlyViewed: customer.recentlyViewedProductIds,
    })
  } catch (error) {
    return next(error)
  }
})

authRouter.get('/activity', requireAuth, async (request, response, next) => {
  try {
    const requestedLimit = Number.parseInt(request.query.limit, 10)
    const limit = Number.isFinite(requestedLimit) ? Math.max(1, Math.min(100, requestedLimit)) : 50
    const activity = await ActivityEvent.find({
      customerId: request.customerId,
      eventType: { $in: ['cart_added', 'cart_removed', 'cart_abandoned', 'checkout_started', 'order_placed', 'product_purchased'] },
      occurredAt: { $gte: new Date(Date.now() - 180 * 24 * 60 * 60 * 1000) },
    }).select('eventType productId productName occurredAt').sort({ occurredAt: -1 }).limit(limit).lean()
    return response.json({ activity })
  } catch (error) {
    return next(error)
  }
})
