import mongoose from 'mongoose'
import { Router } from 'express'
import { requireOwner } from '../middleware/ownerAuth.js'
import { ActivityEvent } from '../models/ActivityEvent.js'
import { Customer } from '../models/Customer.js'
import { MarketingCampaign } from '../models/MarketingCampaign.js'
import { Brand } from '../models/Brand.js'
import { ProductReview } from '../models/ProductReview.js'
import { ShopOrder } from '../models/ShopOrder.js'
import { Product } from '../models/Product.js'
import { awardVerifiedOrder } from '../services/orderRewards.js'
import {
  buildCustomerSummary,
  activityRetentionDays,
  customerSegments,
  getOverview,
  getProductPerformance,
  getRecentActivity,
  loadCustomerSummaries,
  resolveDateRange,
} from '../services/adminAnalytics.js'
import { toCsv } from '../services/csv.js'

export const adminRouter = Router()
adminRouter.use(requireOwner)

const validSegments = new Set(customerSegments.map((segment) => segment.key))
const validCampaignTypes = new Set(['discount', 'loyalty', 'cart_reminder', 'new_product'])
const validOrderStatuses = new Set(['Placed', 'Processing', 'Shipped', 'Delivered'])

function badRequest(message) {
  const error = new Error(message)
  error.status = 400
  return error
}

function getRange(request) {
  try {
    return resolveDateRange({
      range: typeof request.query.range === 'string' ? request.query.range : '30d',
      from: request.query.from,
      to: request.query.to,
    })
  } catch (error) {
    throw badRequest(error.message)
  }
}

function getRegistrationFilter(request) {
  const { from, to } = request.query
  if (from === undefined && to === undefined) return {}
  if (typeof from !== 'string' || typeof to !== 'string') throw badRequest('Provide both registration start and end dates.')
  try {
    const range = resolveDateRange({ range: 'custom', from, to })
    return { createdAt: { $gte: range.start, $lte: range.end } }
  } catch (error) {
    throw badRequest(error.message)
  }
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function toBrandId(value) {
  return value.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

function publicCatalogueProduct(product) {
  return {
    id: product.productId,
    productId: product.productId,
    name: product.name,
    brand: product.brandName || product.brand,
    brandName: product.brandName || product.brand,
    brandId: product.brandId || toBrandId(product.brand),
    category: product.category,
    description: product.description,
    images: product.images,
    originalPrice: product.originalPrice,
    sellingPrice: product.sellingPrice,
    discountPercent: product.originalPrice > 0
      ? Math.max(0, Math.round((product.originalPrice - product.sellingPrice) / product.originalPrice * 100))
      : 0,
    rating: product.rating,
    reviewCount: product.reviewCount,
    stock: product.stock,
    sizes: product.sizes,
    colours: product.colours,
    specifications: product.specifications,
    tags: product.tags,
    status: product.status,
    sampleListing: product.sampleListing,
    createdAt: product.createdAt,
    updatedAt: product.updatedAt,
  }
}

function validateCatalogueProduct(input, partial = false) {
  const allowed = new Set([
    'productId', 'name', 'brand', 'category', 'description', 'images',
    'originalPrice', 'sellingPrice', 'stock', 'sizes', 'colours',
    'specifications', 'tags', 'status',
  ])
  if (!input || typeof input !== 'object' || Object.keys(input).some((key) => !allowed.has(key))) {
    throw badRequest('Product fields are invalid.')
  }
  const fields = ['name', 'brand', 'category', 'description', 'images', 'originalPrice', 'sellingPrice', 'stock']
  if (!partial && fields.some((field) => input[field] === undefined)) {
    throw badRequest('Name, brand, category, description, images, original price, selling price, and stock are required.')
  }
  const result = {}
  for (const field of ['name', 'brand', 'category', 'description']) {
    if (input[field] === undefined) continue
    const limits = { name: 180, brand: 100, category: 100, description: 2000 }
    if (typeof input[field] !== 'string' || !input[field].trim() || input[field].trim().length > limits[field]) {
      throw badRequest(`${field} is required and must be within its maximum length.`)
    }
    result[field] = input[field].trim()
  }
  if (result.brand !== undefined) {
    result.brandName = result.brand
    result.brandId = toBrandId(result.brand)
  }
  if (input.productId !== undefined) {
    if (typeof input.productId !== 'string' || !/^[a-z0-9][a-z0-9-]{1,99}$/.test(input.productId)) {
      throw badRequest('Product ID must be a 2–100 character lowercase slug.')
    }
    result.productId = input.productId
  }
  if (input.images !== undefined) {
    if (!Array.isArray(input.images) || input.images.length < 1 || input.images.length > 8
        || input.images.some((image) => typeof image !== 'string' || image.length > 1000 || !/^https:\/\//i.test(image))) {
      throw badRequest('Add between 1 and 8 secure HTTPS product image URLs.')
    }
    result.images = input.images
  }
  for (const field of ['originalPrice', 'sellingPrice', 'stock']) {
    if (input[field] === undefined) continue
    if (!Number.isFinite(input[field]) || input[field] < 0 || input[field] > 100000000
      || (field === 'stock' && !Number.isInteger(input[field]))) {
      throw badRequest(`${field} must be a valid non-negative ${field === 'stock' ? 'whole number' : 'amount'}.`)
    }
    result[field] = input[field]
  }
  if (input.sizes !== undefined || !partial) result.sizes = input.sizes || []
  if (input.colours !== undefined || !partial) result.colours = input.colours || []
  if (input.tags !== undefined || !partial) result.tags = input.tags || []
  for (const field of ['sizes', 'colours', 'tags']) {
    if (!Array.isArray(result[field]) || result[field].length > 30
        || result[field].some((value) => typeof value !== 'string' || value.trim().length > 80)) {
      throw badRequest(`${field} must be a list of up to 30 short text values.`)
    }
    result[field] = result[field].map((value) => value.trim()).filter(Boolean)
  }
  if (input.specifications !== undefined || !partial) {
    if (!input.specifications || typeof input.specifications !== 'object' || Array.isArray(input.specifications)) {
      throw badRequest('Specifications must be an object of product attributes.')
    }
    result.specifications = input.specifications
  }
  if (input.status !== undefined) {
    if (!['active', 'inactive'].includes(input.status)) throw badRequest('Choose active or inactive product status.')
    result.status = input.status
  }
  if (result.originalPrice !== undefined && result.sellingPrice !== undefined && result.originalPrice < result.sellingPrice) {
    throw badRequest('Original price cannot be lower than the selling price.')
  }
  return result
}

function validateBrand(input, partial = false) {
  const allowed = new Set(['name', 'description', 'logoUrl', 'featured', 'status'])
  if (!input || typeof input !== 'object' || Object.keys(input).some((key) => !allowed.has(key))) {
    throw badRequest('Brand fields are invalid.')
  }
  const result = {}
  if (!partial || input.name !== undefined) {
    if (typeof input.name !== 'string' || !input.name.trim() || input.name.trim().length > 100) {
      throw badRequest('Brand name is required and must be 100 characters or fewer.')
    }
    result.name = input.name.trim()
    result.brandId = toBrandId(result.name)
    if (!result.brandId) throw badRequest('Brand name must contain letters or numbers.')
  }
  if (!partial || input.description !== undefined) {
    const description = input.description ?? ''
    if (typeof description !== 'string' || description.trim().length > 500) {
      throw badRequest('Brand description must be 500 characters or fewer.')
    }
    result.description = description.trim()
  }
  if (!partial || input.logoUrl !== undefined) {
    const logoUrl = input.logoUrl ?? ''
    if (typeof logoUrl !== 'string' || logoUrl.length > 1000
      || (logoUrl && !/^https:\/\//i.test(logoUrl))) {
      throw badRequest('Brand logo URL must be an HTTPS URL or empty.')
    }
    result.logoUrl = logoUrl.trim()
  }
  if (!partial || input.featured !== undefined) {
    if (input.featured !== undefined && typeof input.featured !== 'boolean') {
      throw badRequest('Featured must be true or false.')
    }
    result.featured = input.featured ?? false
  }
  if (input.status !== undefined) {
    if (!['active', 'inactive'].includes(input.status)) throw badRequest('Choose active or inactive brand status.')
    result.status = input.status
  }
  return result
}

async function getBrandPerformance() {
  const [brands, productStats, paidOrders] = await Promise.all([
    Brand.find({}).sort({ featured: -1, name: 1 }).lean(),
    Product.aggregate([
      { $match: { status: 'active' } },
      { $group: {
        _id: { $ifNull: ['$brandId', '$brand'] },
        name: { $first: { $ifNull: ['$brandName', '$brand'] } },
        products: { $sum: 1 },
        views: { $sum: '$views' },
        likes: { $sum: '$likes' },
        purchases: { $sum: '$purchases' },
      } },
    ]),
    ShopOrder.find({ paymentStatus: 'paid', paymentMethod: { $ne: 'demo_online' } })
      .select('items total')
      .lean(),
  ])
  const metrics = new Map(productStats.map((row) => [String(row._id), {
    products: row.products,
    views: row.views,
    likes: row.likes,
    purchases: 0,
    revenue: 0,
  }]))
  for (const order of paidOrders) {
    const items = order.items || []
    const itemSubtotal = items.reduce((sum, item) => sum + Number(item.priceInRupees || 0) * Number(item.quantity || 0), 0)
    for (const item of items) {
      const brandId = toBrandId(item.brand || 'Unbranded')
      const row = metrics.get(brandId) || { products: 0, views: 0, likes: 0, purchases: 0, revenue: 0 }
      const itemSubtotalValue = Number(item.priceInRupees || 0) * Number(item.quantity || 0)
      row.purchases += Number(item.quantity || 0)
      row.revenue += itemSubtotal ? Number(order.total || 0) * itemSubtotalValue / itemSubtotal : 0
      metrics.set(brandId, row)
    }
  }
  const result = brands.map((brand) => ({
    ...brand,
    ...(metrics.get(brand.brandId) || { products: 0, views: 0, likes: 0, purchases: 0, revenue: 0 }),
  }))
  const registeredIds = new Set(brands.map((brand) => brand.brandId))
  for (const row of productStats) {
    const id = String(row._id)
    if (registeredIds.has(id)) continue
    result.push({
      brandId: toBrandId(row.name || id),
      name: row.name || id,
      description: '',
      logoUrl: '',
      featured: false,
      status: 'active',
      ...metrics.get(id),
    })
  }
  return result
}

function getOrderDiscount(order) {
  return order.discount ?? (order.productDiscount || 0) + (order.couponDiscount || 0) + (order.pointsRedeemed || 0)
}

function csvResponse(response, report, rows, columns) {
  response.type('text/csv; charset=utf-8')
  response.setHeader('Content-Disposition', `attachment; filename="shopsphere-${report}.csv"`)
  return response.send(toCsv(rows, columns))
}

adminRouter.get('/overview', async (request, response, next) => {
  try {
    return response.json(await getOverview(getRange(request)))
  } catch (error) {
    return next(error)
  }
})

adminRouter.get('/activity', async (request, response, next) => {
  try {
    const requestedLimit = Number.parseInt(request.query.limit, 10)
    const limit = Number.isFinite(requestedLimit) ? Math.max(1, Math.min(100, requestedLimit)) : 30
    return response.json({ activity: await getRecentActivity(limit) })
  } catch (error) {
    return next(error)
  }
})

adminRouter.get('/customers', async (request, response, next) => {
  try {
    const search = typeof request.query.search === 'string' ? request.query.search.trim() : ''
    const category = typeof request.query.category === 'string' ? request.query.category : ''
    const segment = typeof request.query.segment === 'string' ? request.query.segment : ''
    if (search.length > 100) throw badRequest('Search must be 100 characters or fewer.')
    if (category && !await Product.exists({ category, status: 'active' })) throw badRequest('Choose a valid category.')
    if (segment && !validSegments.has(segment)) throw badRequest('Choose a valid customer segment.')

    const customerFilter = getRegistrationFilter(request)
    if (search) {
      const matcher = new RegExp(escapeRegex(search), 'i')
      customerFilter.$or = [{ name: matcher }, { email: matcher }]
    }
    let customers = await loadCustomerSummaries(customerFilter)
    if (category) customers = customers.filter((customer) => customer.favouriteCategories.includes(category))
    if (segment) customers = customers.filter((customer) => customer.segments.includes(segment))

    const page = Math.max(1, Math.min(100000, Number.parseInt(request.query.page, 10) || 1))
    const pageSize = Math.max(1, Math.min(100, Number.parseInt(request.query.pageSize, 10) || 25))
    const offset = (page - 1) * pageSize
    return response.json({
      customers: customers.slice(offset, offset + pageSize),
      total: customers.length,
      page,
      pageSize,
      segments: customerSegments,
    })
  } catch (error) {
    return next(error)
  }
})

adminRouter.get('/customers/:customerId', async (request, response, next) => {
  try {
    if (!mongoose.isValidObjectId(request.params.customerId)) throw badRequest('Customer ID is invalid.')
    const customer = await Customer.findOne({
      _id: request.params.customerId,
      role: { $ne: 'admin' },
    }).select('name email phone address accountStatus createdAt updatedAt lastActiveAt lastLoginAt').lean()
    if (!customer) return response.status(404).json({ error: 'Customer not found.' })

    const [orders, events] = await Promise.all([
      ShopOrder.find({ customerId: customer._id })
        .select('items total subtotal originalSubtotal productDiscount discount couponCode couponDiscount deliveryCharges pointsRedeemed paymentMethod paymentStatus orderStatus demoTransactionId paidAt createdAt updatedAt customer')
        .sort({ createdAt: -1 })
        .limit(100)
        .lean(),
      ActivityEvent.find({
        customerId: customer._id,
        occurredAt: { $gte: new Date(Date.now() - activityRetentionDays * 24 * 60 * 60 * 1000) },
      })
        .select('eventType productId productName customerName customerEmail category page searchQuery occurredAt')
        .sort({ occurredAt: -1 })
        .limit(100)
        .lean(),
    ])
    return response.json({
      customer: {
        ...buildCustomerSummary(customer, orders.filter((order) => order.paymentStatus === 'paid' && order.paymentMethod !== 'demo_online'), events),
        phone: customer.phone || '',
        address: customer.address || '',
        accountStatus: customer.accountStatus || 'active',
        lastLoginAt: customer.lastLoginAt || null,
      },
      orders: orders.map((order) => ({
        id: String(order._id),
        createdAt: order.createdAt,
        updatedAt: order.updatedAt,
        paidAt: order.paidAt,
        paymentMethod: order.paymentMethod,
        paymentStatus: order.paymentStatus,
        orderStatus: order.orderStatus,
        total: order.total,
        subtotal: order.subtotal,
        discount: order.discount ?? (order.productDiscount || 0) + (order.couponDiscount || 0) + (order.pointsRedeemed || 0),
        deliveryCharges: order.deliveryCharges || 0,
        customer: order.customer,
        itemCount: order.items.reduce((sum, item) => sum + item.quantity, 0),
        items: order.items.map((item) => ({
          productId: item.productId,
          name: item.name,
          image: item.image,
          brand: item.brand,
          category: item.category,
          quantity: item.quantity,
          priceInRupees: item.priceInRupees,
        })),
      })),
      activity: events,
    })
  } catch (error) {
    return next(error)
  }
})

adminRouter.get('/products', async (request, response, next) => {
  try {
    return response.json({
      range: getRange(request),
      products: await getProductPerformance(getRange(request)),
    })

    function publicCatalogueProduct(product) {
      return {
        id: product.productId,
        productId: product.productId,
        name: product.name,
        brand: product.brand,
        category: product.category,
        description: product.description,
        images: product.images,
        originalPrice: product.originalPrice,
        sellingPrice: product.sellingPrice,
        discountPercent: product.originalPrice > 0
          ? Math.max(0, Math.round((product.originalPrice - product.sellingPrice) / product.originalPrice * 100))
          : 0,
        rating: product.rating,
        reviewCount: product.reviewCount,
        stock: product.stock,
        sizes: product.sizes,
        colours: product.colours,
        specifications: product.specifications,
        tags: product.tags,
        status: product.status,
        sampleListing: product.sampleListing,
        createdAt: product.createdAt,
        updatedAt: product.updatedAt,
      }
    }

    function validateCatalogueProduct(input, partial = false) {
      const allowed = new Set([
        'productId', 'name', 'brand', 'category', 'description', 'images',
        'originalPrice', 'sellingPrice', 'stock', 'sizes', 'colours',
        'specifications', 'tags', 'status',
      ])
      if (!input || typeof input !== 'object' || Object.keys(input).some((key) => !allowed.has(key))) {
        throw badRequest('Product fields are invalid.')
      }
      const fields = ['name', 'brand', 'category', 'description', 'images', 'originalPrice', 'sellingPrice', 'stock']
      if (!partial && fields.some((field) => input[field] === undefined)) {
        throw badRequest('Name, brand, category, description, images, original price, selling price, and stock are required.')
      }
      const result = {}
      for (const field of ['name', 'brand', 'category', 'description']) {
        if (input[field] === undefined) continue
        const limits = { name: 180, brand: 100, category: 100, description: 2000 }
        if (typeof input[field] !== 'string' || !input[field].trim() || input[field].trim().length > limits[field]) {
          throw badRequest(`${field} is required and must be within its maximum length.`)
        }
        result[field] = input[field].trim()
      }
      if (input.productId !== undefined) {
        if (typeof input.productId !== 'string' || !/^[a-z0-9][a-z0-9-]{1,99}$/.test(input.productId)) {
          throw badRequest('Product ID must be a 2–100 character lowercase slug.')
        }
        result.productId = input.productId
      }
      if (input.images !== undefined) {
        if (!Array.isArray(input.images) || input.images.length < 1 || input.images.length > 8
            || input.images.some((image) => typeof image !== 'string' || image.length > 1000 || !/^https:\/\//i.test(image))) {
          throw badRequest('Add between 1 and 8 secure HTTPS product image URLs.')
        }
        result.images = input.images
      }
      for (const field of ['originalPrice', 'sellingPrice', 'stock']) {
        if (input[field] === undefined) continue
        if (!Number.isFinite(input[field]) || input[field] < 0 || input[field] > 100000000
          || (field === 'stock' && !Number.isInteger(input[field]))) {
          throw badRequest(`${field} must be a valid non-negative ${field === 'stock' ? 'whole number' : 'amount'}.`)
        }
        result[field] = input[field]
      }
      if (input.sizes !== undefined || !partial) result.sizes = input.sizes || []
      if (input.colours !== undefined || !partial) result.colours = input.colours || []
      if (input.tags !== undefined || !partial) result.tags = input.tags || []
      for (const field of ['sizes', 'colours', 'tags']) {
        if (!Array.isArray(result[field]) || result[field].length > 30
            || result[field].some((value) => typeof value !== 'string' || value.trim().length > 80)) {
          throw badRequest(`${field} must be a list of up to 30 short text values.`)
        }
        result[field] = result[field].map((value) => value.trim()).filter(Boolean)
      }
      if (input.specifications !== undefined || !partial) {
        if (!input.specifications || typeof input.specifications !== 'object' || Array.isArray(input.specifications)) {
          throw badRequest('Specifications must be an object of product attributes.')
        }
        result.specifications = input.specifications
      }
      if (input.status !== undefined) {
        if (!['active', 'inactive'].includes(input.status)) throw badRequest('Choose active or inactive product status.')
        result.status = input.status
      }
      if (result.originalPrice !== undefined && result.sellingPrice !== undefined && result.originalPrice < result.sellingPrice) {
        throw badRequest('Original price cannot be lower than the selling price.')
      }
      return result
    }

    adminRouter.get('/catalogue/summary', async (_request, response, next) => {
      try {
        const [total, lowStock, byCategory, byBrand, brandCount, discountedProducts] = await Promise.all([
          Product.countDocuments({ status: 'active' }),
          Product.find({ status: 'active', stock: { $lte: 5 } }).select('productId name stock').sort({ stock: 1, name: 1 }).limit(50).lean(),
          Product.aggregate([{ $match: { status: 'active' } }, { $group: { _id: '$category', count: { $sum: 1 } } }, { $sort: { count: -1 } }]),
          Product.aggregate([{ $match: { status: 'active' } }, { $group: { _id: '$brand', count: { $sum: 1 } } }, { $sort: { count: -1 } }, { $limit: 20 }]),
          Product.distinct('brand', { status: 'active' }).then((values) => values.length),
          Product.countDocuments({ status: 'active', $expr: { $gt: ['$originalPrice', '$sellingPrice'] } }),
        ])
        return response.json({ total, lowStock, byCategory, byBrand, brandCount, discountedProducts })
      } catch (error) {
        return next(error)
      }
    })

    adminRouter.get('/catalogue', async (request, response, next) => {
      try {
        const page = Math.max(1, Number.parseInt(request.query.page, 10) || 1)
        const pageSize = Math.min(48, Math.max(1, Number.parseInt(request.query.pageSize, 10) || 12))
        const search = typeof request.query.search === 'string' ? request.query.search.trim() : ''
        if (search.length > 100) throw badRequest('Product search must be 100 characters or fewer.')
        const filter = {}
        if (request.query.status !== 'all') filter.status = request.query.status === 'inactive' ? 'inactive' : 'active'
        if (search) {
          const matcher = new RegExp(escapeRegex(search), 'i')
          filter.$or = [{ name: matcher }, { brand: matcher }, { category: matcher }, { productId: matcher }]
        }
        const [products, total] = await Promise.all([
          Product.find(filter).sort({ updatedAt: -1 }).skip((page - 1) * pageSize).limit(pageSize).lean(),
          Product.countDocuments(filter),
        ])
        return response.json({ products: products.map(publicCatalogueProduct), total, page, pageSize, pages: Math.ceil(total / pageSize) })
      } catch (error) {
        return next(error)
      }
    })

    adminRouter.post('/catalogue', async (request, response, next) => {
      try {
        const product = await Product.create({ ...validateCatalogueProduct(request.body), sampleListing: false })
        return response.status(201).json({ product: publicCatalogueProduct(product) })
      } catch (error) {
        if (error.code === 11000) return next(badRequest('That product ID already exists.'))
        return next(error)
      }
    })

    adminRouter.patch('/catalogue/:productId', async (request, response, next) => {
      try {
        if (request.body?.productId !== undefined) throw badRequest('Product ID cannot be changed after creation.')
        const updates = validateCatalogueProduct(request.body, true)
        const current = await Product.findOne({ productId: request.params.productId }).select('originalPrice sellingPrice').lean()
        if (!current) return response.status(404).json({ error: 'Product was not found.' })
        const originalPrice = updates.originalPrice ?? current.originalPrice
        const sellingPrice = updates.sellingPrice ?? current.sellingPrice
        if (originalPrice < sellingPrice) throw badRequest('Original price cannot be lower than the selling price.')
        const product = await Product.findOneAndUpdate(
          { productId: request.params.productId },
          { $set: updates },
          { new: true, runValidators: true },
        ).lean()
        if (!product) return response.status(404).json({ error: 'Product was not found.' })
        return response.json({ product: publicCatalogueProduct(product) })
      } catch (error) {
        return next(error)
      }
    })

    adminRouter.delete('/catalogue/:productId', async (request, response, next) => {
      try {
        const product = await Product.findOneAndUpdate(
          { productId: request.params.productId, status: 'active' },
          { $set: { status: 'inactive' } },
          { new: true },
        )
        if (!product) return response.status(404).json({ error: 'Active product was not found.' })
        return response.json({ product: publicCatalogueProduct(product) })
      } catch (error) {
        return next(error)
      }
    })
  } catch (error) {
    return next(error)
  }
})

adminRouter.get('/catalogue/summary', async (_request, response, next) => {
  try {
    const [total, lowStock, byCategory, byBrand, brandCount, discountedProducts] = await Promise.all([
      Product.countDocuments({ status: 'active' }),
      Product.find({ status: 'active', stock: { $lte: 5 } }).select('productId name stock').sort({ stock: 1, name: 1 }).limit(50).lean(),
      Product.aggregate([{ $match: { status: 'active' } }, { $group: { _id: '$category', count: { $sum: 1 } } }, { $sort: { count: -1 } }]),
      Product.aggregate([{ $match: { status: 'active' } }, { $group: { _id: { $ifNull: ['$brandName', '$brand'] }, count: { $sum: 1 } } }, { $sort: { count: -1 } }, { $limit: 20 }]),
      Brand.countDocuments({ status: 'active' }),
      Product.countDocuments({ status: 'active', $expr: { $gt: ['$originalPrice', '$sellingPrice'] } }),
    ])
    return response.json({ total, lowStock, byCategory, byBrand, brandCount, discountedProducts })
  } catch (error) {
    return next(error)
  }
})

adminRouter.get('/catalogue', async (request, response, next) => {
  try {
    const page = Math.max(1, Number.parseInt(request.query.page, 10) || 1)
    const pageSize = Math.min(48, Math.max(1, Number.parseInt(request.query.pageSize, 10) || 12))
    const search = typeof request.query.search === 'string' ? request.query.search.trim() : ''
    if (search.length > 100) throw badRequest('Product search must be 100 characters or fewer.')
    const filter = {}
    if (request.query.status !== 'all') filter.status = request.query.status === 'inactive' ? 'inactive' : 'active'
    if (search) {
      const matcher = new RegExp(escapeRegex(search), 'i')
      filter.$or = [{ name: matcher }, { brand: matcher }, { brandName: matcher }, { category: matcher }, { productId: matcher }]
    }
    const [products, total] = await Promise.all([
      Product.find(filter).sort({ updatedAt: -1 }).skip((page - 1) * pageSize).limit(pageSize).lean(),
      Product.countDocuments(filter),
    ])
    return response.json({ products: products.map(publicCatalogueProduct), total, page, pageSize, pages: Math.ceil(total / pageSize) })
  } catch (error) {
    return next(error)
  }
})

adminRouter.post('/catalogue', async (request, response, next) => {
  try {
    const values = validateCatalogueProduct(request.body)
    if (!await Brand.exists({ brandId: values.brandId, status: 'active' })) {
      throw badRequest('Choose an active brand. Create it from the owner Brands page if it does not exist.')
    }
    const product = await Product.create({ ...values, sampleListing: false })
    return response.status(201).json({ product: publicCatalogueProduct(product) })
  } catch (error) {
    if (error.code === 11000) return next(badRequest('That product ID already exists.'))
    return next(error)
  }
})

adminRouter.patch('/catalogue/:productId', async (request, response, next) => {
  try {
    if (request.body?.productId !== undefined) throw badRequest('Product ID cannot be changed after creation.')
    const updates = validateCatalogueProduct(request.body, true)
    const current = await Product.findOne({ productId: request.params.productId }).select('originalPrice sellingPrice brandId brand').lean()
    if (!current) return response.status(404).json({ error: 'Product was not found.' })
    const originalPrice = updates.originalPrice ?? current.originalPrice
    const sellingPrice = updates.sellingPrice ?? current.sellingPrice
    if (originalPrice < sellingPrice) throw badRequest('Original price cannot be lower than the selling price.')
    if (updates.brandId && !await Brand.exists({ brandId: updates.brandId, status: 'active' })) {
      throw badRequest('Choose an active brand. Create it from the owner Brands page if it does not exist.')
    }
    const product = await Product.findOneAndUpdate(
      { productId: request.params.productId },
      { $set: updates },
      { new: true, runValidators: true },
    ).lean()
    if (!product) return response.status(404).json({ error: 'Product was not found.' })
    return response.json({ product: publicCatalogueProduct(product) })
  } catch (error) {
    return next(error)
  }
})

adminRouter.delete('/catalogue/:productId', async (request, response, next) => {
  try {
    const product = await Product.findOneAndUpdate(
      { productId: request.params.productId, status: 'active' },
      { $set: { status: 'inactive' } },
      { new: true },
    )
    if (!product) return response.status(404).json({ error: 'Active product was not found.' })
    return response.json({ product: publicCatalogueProduct(product) })
  } catch (error) {
    return next(error)
  }
})

adminRouter.get('/brands/analytics', async (_request, response, next) => {
  try {
    const brands = await getBrandPerformance()
    return response.json({
      mostViewed: [...brands].sort((a, b) => b.views - a.views).slice(0, 10),
      mostPurchased: [...brands].sort((a, b) => b.purchases - a.purchases).slice(0, 10),
      brands: [...brands].sort((a, b) => b.revenue - a.revenue),
    })
  } catch (error) {
    return next(error)
  }
})

adminRouter.get('/brands', async (_request, response, next) => {
  try {
    return response.json({ brands: await getBrandPerformance() })
  } catch (error) {
    return next(error)
  }
})

adminRouter.post('/brands', async (request, response, next) => {
  try {
    const values = validateBrand(request.body)
    const brand = await Brand.create({ ...values, status: 'active' })
    return response.status(201).json({ brand })
  } catch (error) {
    if (error.code === 11000) return next(badRequest('A brand with that name already exists.'))
    return next(error)
  }
})

adminRouter.patch('/brands/:brandId', async (request, response, next) => {
  try {
    const updates = validateBrand(request.body, true)
    const current = await Brand.findOne({ brandId: request.params.brandId })
    if (!current) return response.status(404).json({ error: 'Brand was not found.' })
    const nextBrandId = updates.brandId || current.brandId
    const nextName = updates.name || current.name
    if (nextBrandId !== current.brandId && await Brand.exists({ brandId: nextBrandId, _id: { $ne: current._id } })) {
      throw badRequest('A brand with that name already exists.')
    }
    if (updates.status === 'inactive') {
      const activeProducts = await Product.countDocuments({
        status: 'active',
        $or: [{ brandId: current.brandId }, { brand: current.name }],
      })
      if (activeProducts) {
        throw badRequest('Reassign or deactivate this brand’s active products before deactivating the brand.')
      }
    }
    if (nextBrandId !== current.brandId) {
      await Product.updateMany(
        { $or: [{ brandId: current.brandId }, { brand: current.name }] },
        { $set: { brand: nextName, brandName: nextName, brandId: nextBrandId } },
      )
    }
    Object.assign(current, updates)
    current.brandId = nextBrandId
    const brand = await current.save()
    return response.json({ brand })
  } catch (error) {
    if (error.code === 11000) return next(badRequest('A brand with that name already exists.'))
    return next(error)
  }
})

adminRouter.delete('/brands/:brandId', async (request, response, next) => {
  try {
    const brand = await Brand.findOne({ brandId: request.params.brandId, status: 'active' })
    if (!brand) return response.status(404).json({ error: 'Active brand was not found.' })
    const activeProducts = await Product.countDocuments({
      status: 'active',
      $or: [{ brandId: brand.brandId }, { brand: brand.name }],
    })
    if (activeProducts) throw badRequest('Reassign or deactivate this brand’s active products before deleting the brand.')
    brand.status = 'inactive'
    await brand.save()
    return response.json({ brand })
  } catch (error) {
    return next(error)
  }
})

adminRouter.get('/orders', async (request, response, next) => {
  try {
    const search = typeof request.query.search === 'string' ? request.query.search.trim() : ''
    const orderStatus = typeof request.query.orderStatus === 'string' ? request.query.orderStatus : ''
    const paymentStatus = typeof request.query.paymentStatus === 'string' ? request.query.paymentStatus : ''
    if (search.length > 100) throw badRequest('Order search must be 100 characters or fewer.')
    if (orderStatus && !validOrderStatuses.has(orderStatus)) throw badRequest('Choose a valid order status.')
    const validPaymentStatuses = new Set(['created', 'pending', 'paid', 'failed', 'cancelled'])
    if (paymentStatus && !validPaymentStatuses.has(paymentStatus)) throw badRequest('Choose a valid payment status.')

    const filter = {}
    if (orderStatus) filter.orderStatus = orderStatus
    if (paymentStatus) filter.paymentStatus = paymentStatus
    if (search) {
      const matcher = new RegExp(escapeRegex(search), 'i')
      filter.$or = [
        { 'customer.name': matcher },
        { 'customer.email': matcher },
      ]
      if (mongoose.isValidObjectId(search)) filter.$or.push({ _id: new mongoose.Types.ObjectId(search) })
    }
    if (request.query.from !== undefined || request.query.to !== undefined) {
      try {
        const range = resolveDateRange({ range: 'custom', from: request.query.from, to: request.query.to })
        filter.createdAt = { $gte: range.start, $lte: range.end }
      } catch (error) {
        throw badRequest(error.message)
      }
    }
    const page = Math.max(1, Math.min(100000, Number.parseInt(request.query.page, 10) || 1))
    const pageSize = Math.max(1, Math.min(100, Number.parseInt(request.query.pageSize, 10) || 25))
    const [orders, total] = await Promise.all([
      ShopOrder.find(filter)
      .select('customerId customer items subtotal originalSubtotal productDiscount discount couponCode couponDiscount deliveryCharges pointsRedeemed total amountInPaise paymentMethod paymentStatus orderStatus demoTransactionId createdAt updatedAt paidAt')
      .sort({ createdAt: -1 })
      .skip((page - 1) * pageSize)
      .limit(pageSize)
      .lean(),
      ShopOrder.countDocuments(filter),
    ])
    return response.json({
      orders: orders.map((order) => ({ ...order, discount: getOrderDiscount(order), deliveryCharges: order.deliveryCharges || 0, id: String(order._id) })),
      total,
      page,
      pageSize,
    })
  } catch (error) {
    return next(error)
  }
})

adminRouter.get('/orders/:orderId', async (request, response, next) => {
  try {
    if (!mongoose.isValidObjectId(request.params.orderId)) throw badRequest('Order ID is invalid.')
    const order = await ShopOrder.findById(request.params.orderId)
      .select('customerId customer items subtotal originalSubtotal productDiscount discount couponCode couponDiscount deliveryCharges pointsRedeemed total amountInPaise paymentMethod paymentStatus orderStatus demoTransactionId failureReason createdAt updatedAt paidAt')
      .lean()
    if (!order) return response.status(404).json({ error: 'Order not found.' })
    return response.json({
      order: {
        ...order,
        discount: getOrderDiscount(order),
        deliveryCharges: order.deliveryCharges || 0,
        id: String(order._id),
      },
    })
  } catch (error) {
    return next(error)
  }
})

adminRouter.patch('/orders/:orderId', async (request, response, next) => {
  try {
    if (!mongoose.isValidObjectId(request.params.orderId)) throw badRequest('Order ID is invalid.')
    const { orderStatus, paymentStatus } = request.body || {}
    if (orderStatus !== undefined && !validOrderStatuses.has(orderStatus)) {
      throw badRequest('Choose a valid order status.')
    }
    if (orderStatus === undefined && paymentStatus === undefined) throw badRequest('Provide an order or payment status to update.')

    const order = await ShopOrder.findById(request.params.orderId)
    if (!order) return response.status(404).json({ error: 'Order not found.' })
    const updates = {}
    if (orderStatus !== undefined) updates.orderStatus = orderStatus
    if (paymentStatus !== undefined) {
      if (order.paymentMethod !== 'cod' || !['pending', 'paid'].includes(order.paymentStatus) || paymentStatus !== 'paid') {
        throw badRequest('Only a pending COD order can be marked paid when payment is collected.')
      }
      if (order.paymentStatus === 'pending') {
        updates.paymentStatus = 'paid'
        updates.paidAt = new Date()
      }
    }
    const filter = paymentStatus === 'paid'
      ? { _id: order._id, paymentMethod: 'cod', paymentStatus: order.paymentStatus }
      : { _id: order._id }
    const updatedOrder = await ShopOrder.findOneAndUpdate(filter, { $set: updates }, { new: true, runValidators: true })
    if (!updatedOrder) throw badRequest('Order state changed. Refresh the order list and try again.')
    if (paymentStatus === 'paid') await awardVerifiedOrder(updatedOrder)
    return response.json({ order: { id: String(updatedOrder._id), orderStatus: updatedOrder.orderStatus, paymentStatus: updatedOrder.paymentStatus, paidAt: updatedOrder.paidAt } })
  } catch (error) {
    return next(error)
  }
})

adminRouter.get('/feedback', async (request, response, next) => {
  try {
    const filter = {}
    if (typeof request.query.productId === 'string' && request.query.productId) {
      if (!await Product.exists({ productId: request.query.productId, status: 'active' })) throw badRequest('Choose a valid product.')
      filter.productId = request.query.productId
    }
    if (request.query.rating !== undefined) {
      const rating = Number(request.query.rating)
      if (!Number.isInteger(rating) || rating < 1 || rating > 5) throw badRequest('Rating must be between 1 and 5.')
      filter.rating = rating
    }
    const feedback = await ProductReview.find(filter)
      .select('productId customerName rating title comment createdAt')
      .sort({ createdAt: -1 })
      .limit(250)
      .lean()
    return response.json({ feedback })
  } catch (error) {
    return next(error)
  }
})

adminRouter.get('/campaigns', async (_request, response, next) => {
  try {
    const campaigns = await MarketingCampaign.find()
      .select('-__v')
      .sort({ createdAt: -1 })
      .limit(100)
      .lean()
    return response.json({ campaigns })
  } catch (error) {
    return next(error)
  }
})

adminRouter.post('/campaigns', async (request, response, next) => {
  try {
    const { name, offerType, targetSegment, campaignType, message, status, startsAt, endsAt, usageLimit } = request.body || {}
    if (typeof name !== 'string' || name.trim().length < 3 || name.trim().length > 100) {
      throw badRequest('Campaign name must be between 3 and 100 characters.')
    }
    const validOfferTypes = new Set(['daily_deal', 'flash_sale', 'first_order', 'welcome_coupon', 'referral_rewards', 'festival_sale', 'free_delivery', 'loyalty_rewards', 'wishlist_price_drop', 'limited_time'])
    if (offerType !== undefined && !validOfferTypes.has(offerType)) throw badRequest('Choose a valid offer type.')
    if (typeof targetSegment !== 'string' || (targetSegment !== 'all' && !validSegments.has(targetSegment))) {
      throw badRequest('Choose a valid target segment.')
    }
    if (!validCampaignTypes.has(campaignType)) throw badRequest('Choose a valid campaign type.')
    if (typeof message !== 'string' || message.trim().length < 3 || message.trim().length > 500) {
      throw badRequest('Campaign description must be between 3 and 500 characters.')
    }
    if (!['draft', 'active', 'paused'].includes(status)) throw badRequest('Choose a valid campaign status.')

    const couponCode = typeof request.body.couponCode === 'string'
      ? request.body.couponCode.trim().toUpperCase()
      : ''
    const discountPercent = request.body.discountPercent === undefined ? 0 : Number(request.body.discountPercent)
    if (campaignType === 'discount') {
      if (!/^[A-Z0-9_-]{3,32}$/.test(couponCode)) throw badRequest('Discount campaigns need a 3–32 character coupon code.')
      if (!Number.isInteger(discountPercent) || discountPercent < 1 || discountPercent > 50) {
        throw badRequest('Discount must be a whole percentage from 1 to 50.')
      }
    } else if (couponCode || discountPercent !== 0) {
      throw badRequest('Only discount campaigns can define a coupon or percentage.')
    }

    const startDate = startsAt ? new Date(startsAt) : new Date()
    const endDate = endsAt ? new Date(endsAt) : null
    if (Number.isNaN(startDate.getTime()) || (endDate && Number.isNaN(endDate.getTime())) || (endDate && endDate <= startDate)) {
      throw badRequest('Campaign dates are invalid.')
    }
    if (status === 'active' && endDate && endDate <= new Date()) throw badRequest('An expired campaign cannot be activated.')
    if (usageLimit !== undefined && usageLimit !== null && (!Number.isInteger(usageLimit) || usageLimit < 1 || usageLimit > 10000000)) {
      throw badRequest('Usage limit must be a whole number between 1 and 10,000,000, or blank for unlimited.')
    }

    const campaign = await MarketingCampaign.create({
      name: name.trim(),
      offerType: offerType || 'limited_time',
      targetSegment,
      campaignType,
      message: message.trim(),
      couponCode: couponCode || undefined,
      discountPercent: campaignType === 'discount' ? discountPercent : 0,
      status,
      startsAt: startDate,
      endsAt: endDate,
      usageLimit: usageLimit ?? null,
      createdBy: request.ownerId,
    })

    adminRouter.patch('/campaigns/:campaignId', async (request, response, next) => {
      try {
        if (!mongoose.isValidObjectId(request.params.campaignId)) throw badRequest('Campaign ID is invalid.')
        const body = request.body || {}
        const allowed = new Set(['name', 'message', 'status', 'startsAt', 'endsAt', 'discountPercent', 'usageLimit', 'offerType'])
        if (Object.keys(body).length === 0 || Object.keys(body).some((key) => !allowed.has(key))) {
          throw badRequest('Provide editable campaign fields only.')
        }
        const campaign = await MarketingCampaign.findById(request.params.campaignId)
        if (!campaign) return response.status(404).json({ error: 'Campaign was not found.' })
        if (body.offerType !== undefined) {
          const validOfferTypes = new Set(['daily_deal', 'flash_sale', 'first_order', 'welcome_coupon', 'referral_rewards', 'festival_sale', 'free_delivery', 'loyalty_rewards', 'wishlist_price_drop', 'limited_time'])
          if (!validOfferTypes.has(body.offerType)) throw badRequest('Choose a valid offer type.')
          campaign.offerType = body.offerType
        }
        if (body.name !== undefined) {
          if (typeof body.name !== 'string' || body.name.trim().length < 3 || body.name.trim().length > 100) throw badRequest('Campaign name must be between 3 and 100 characters.')
          campaign.name = body.name.trim()
        }
        if (body.message !== undefined) {
          if (typeof body.message !== 'string' || body.message.trim().length < 3 || body.message.trim().length > 500) throw badRequest('Campaign description must be between 3 and 500 characters.')
          campaign.message = body.message.trim()
        }
        if (body.status !== undefined) {
          if (!['draft', 'active', 'paused'].includes(body.status)) throw badRequest('Choose a valid campaign status.')
          campaign.status = body.status
        }
        if (body.discountPercent !== undefined) {
          if (!Number.isInteger(body.discountPercent) || body.discountPercent < 1 || body.discountPercent > 50 || campaign.campaignType !== 'discount') {
            throw badRequest('Discount must be a whole percentage from 1 to 50.')
          }
          campaign.discountPercent = body.discountPercent
        }
        if (body.usageLimit !== undefined) {
          if (body.usageLimit !== null && (!Number.isInteger(body.usageLimit) || body.usageLimit < 1 || body.usageLimit > 10000000)) {
            throw badRequest('Usage limit must be a whole number between 1 and 10,000,000, or null for unlimited.')
          }
          if (body.usageLimit !== null && body.usageLimit < campaign.usageCount) throw badRequest('Usage limit cannot be lower than uses already recorded.')
          campaign.usageLimit = body.usageLimit
        }
        if (body.startsAt !== undefined) {
          const start = new Date(body.startsAt)
          if (Number.isNaN(start.getTime())) throw badRequest('Campaign start date is invalid.')
          campaign.startsAt = start
        }
        if (body.endsAt !== undefined) {
          const end = body.endsAt ? new Date(body.endsAt) : null
          if (body.endsAt && Number.isNaN(end.getTime())) throw badRequest('Campaign expiry date is invalid.')
          campaign.endsAt = end
        }
        if (campaign.endsAt && campaign.endsAt <= campaign.startsAt) throw badRequest('Campaign expiry must be after its start date.')
        if (campaign.status === 'active' && campaign.endsAt && campaign.endsAt <= new Date()) throw badRequest('An expired campaign cannot be activated.')
        await campaign.save()
        return response.json({ campaign })
      } catch (error) {
        return next(error)
      }
    })
    return response.status(201).json({ campaign })
  } catch (error) {
    if (error.code === 11000) return next(badRequest('That coupon code is already in use.'))
    return next(error)
  }
})

adminRouter.get('/exports/:report', async (request, response, next) => {
  try {
    const { report } = request.params
    const range = getRange(request)
    if (report === 'customers') {
      const customers = await loadCustomerSummaries({ createdAt: { $gte: range.start, $lte: range.end } })
      const columns = [
        { label: 'Customer ID', value: (row) => row.id },
        { label: 'Name', value: (row) => row.name },
        { label: 'Email', value: (row) => row.email },
        { label: 'Registration date', value: (row) => row.registrationDate?.toISOString?.() || row.registrationDate },
        { label: 'Orders', value: (row) => row.totalOrders },
        { label: 'Total spending INR', value: (row) => row.totalSpend },
        { label: 'Favourite categories', value: (row) => row.favouriteCategories.join('; ') },
        { label: 'Favourite brands', value: (row) => row.favouriteBrands.join('; ') },
        { label: 'Segments', value: (row) => row.segments.join('; ') },
        { label: 'Last active', value: (row) => row.lastActiveAt?.toISOString?.() || row.lastActiveAt },
      ]
      return csvResponse(response, report, customers.slice(0, 100000), columns)
    }
    if (report === 'sales') {
      const orders = await ShopOrder.find({
        paymentStatus: 'paid',
        paymentMethod: { $ne: 'demo_online' },
        paidAt: { $gte: range.start, $lte: range.end },
      }).select('customerId items total paymentMethod paidAt').sort({ paidAt: -1 }).limit(100000).lean()
      const columns = [
        { label: 'Order ID', value: (row) => row.id },
        { label: 'Paid at', value: (row) => row.paidAt?.toISOString?.() || row.paidAt },
        { label: 'Customer ID', value: (row) => row.customerId },
        { label: 'Item quantity', value: (row) => row.items.reduce((sum, item) => sum + item.quantity, 0) },
        { label: 'Revenue INR', value: (row) => row.total },
      ]
      return csvResponse(response, report, orders.map((order) => ({ ...order, id: String(order._id) })), columns)
    }
    if (report === 'products') {
      const products = await getProductPerformance(range)
      const columns = [
        { label: 'Product ID', value: (row) => row.productId },
        { label: 'Product', value: (row) => row.name },
        { label: 'Brand', value: (row) => row.brand },
        { label: 'Category', value: (row) => row.category },
        { label: 'Views', value: (row) => row.views },
        { label: 'Clicks', value: (row) => row.clicks },
        { label: 'Product likes', value: (row) => row.likes },
        { label: 'Wishlist additions', value: (row) => row.wishlistAdditions },
        { label: 'Cart additions', value: (row) => row.cartAdditions },
        { label: 'Purchases', value: (row) => row.purchases },
        { label: 'Revenue INR', value: (row) => row.revenue },
        { label: 'Conversion percent', value: (row) => row.conversionRate },
        { label: 'Cart abandonments', value: (row) => row.cartAbandonments },
      ]
      return csvResponse(response, report, products, columns)
    }
    if (report === 'activity') {
      const eventStart = new Date(Math.max(range.start.getTime(), Date.now() - activityRetentionDays * 24 * 60 * 60 * 1000))
      const events = await ActivityEvent.find({ occurredAt: { $gte: eventStart, $lte: range.end } })
        .select('customerId customerName customerEmail anonymousSessionId eventType productId productName category page searchQuery occurredAt')
        .sort({ occurredAt: -1 })
        .limit(100000)
        .lean()
      const columns = [
        { label: 'Visitor type', value: (row) => row.customerId ? 'customer' : 'anonymous' },
        { label: 'Event', value: (row) => row.eventType },
        { label: 'Customer name', value: (row) => row.customerName },
        { label: 'Customer email', value: (row) => row.customerEmail },
        { label: 'Product ID', value: (row) => row.productId },
        { label: 'Product', value: (row) => row.productName },
        { label: 'Category', value: (row) => row.category },
        { label: 'Page', value: (row) => row.page },
        { label: 'Search query', value: (row) => row.searchQuery },
        { label: 'Occurred at', value: (row) => row.occurredAt?.toISOString?.() || row.occurredAt },
      ]
      return csvResponse(response, report, events, columns)
    }
    throw badRequest('Choose customers, sales, products, or activity.')
  } catch (error) {
    return next(error)
  }
})

