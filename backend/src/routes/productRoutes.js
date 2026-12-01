import { Router } from 'express'
import { Product } from '../models/Product.js'
import { Brand } from '../models/Brand.js'
import { MarketingCampaign } from '../models/MarketingCampaign.js'

export const productRouter = Router()

const maxPageSize = 48

function toBrandId(value) {
  return value.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

function toProduct(product) {
  const discount = product.originalPrice > 0
    ? Math.max(0, Math.round((product.originalPrice - product.sellingPrice) / product.originalPrice * 100))
    : 0
  return {
    id: product.productId,
    productId: product.productId,
    name: product.name,
    brand: product.brand,
    brandName: product.brandName || product.brand,
    brandId: product.brandId || toBrandId(product.brand),
    category: product.category,
    description: product.description,
    images: product.images,
    image: product.images[0],
    originalPriceInRupees: product.originalPrice,
    priceInRupees: product.sellingPrice,
    discount,
    rating: product.rating,
    reviews: product.reviewCount,
    inStock: product.stock > 0,
    stock: product.stock,
    sizes: product.sizes,
    colours: product.colours,
    specifications: product.specifications,
    tags: product.tags,
    sampleListing: product.sampleListing,
    createdAt: product.createdAt,
    updatedAt: product.updatedAt,
    popularity: product.views + product.likes + product.wishlistAdditions + product.cartAdditions,
    purchases: product.purchases || 0,
    arrivalOrder: product.createdAt?.getTime?.() || 0,
  }
}

function parseBound(value, field) {
  if (value === undefined || value === '') return undefined
  const parsed = Number(value)
  if (!Number.isFinite(parsed) || parsed < 0 || parsed > 100000000) {
    const error = new Error(`${field} must be a non-negative number.`)
    error.status = 400
    throw error
  }
  return parsed
}

function parseList(value) {
  return typeof value === 'string'
    ? value.split(',').map((item) => item.trim()).filter(Boolean).slice(0, 20)
    : []
}

function badRequest(message) {
  const error = new Error(message)
  error.status = 400
  return error
}

productRouter.get('/categories', async (_request, response, next) => {
  try {
    const categories = await Product.aggregate([
      { $match: { status: 'active' } },
      { $group: { _id: '$category', count: { $sum: 1 } } },
      { $sort: { _id: 1 } },
    ])
    return response.json({ categories: categories.map(({ _id, count }) => ({ name: _id, count })) })
  } catch (error) {
    return next(error)
  }
})

productRouter.get('/brands', async (request, response, next) => {
  try {
    const search = typeof request.query.q === 'string' ? request.query.q.trim() : ''
    if (search.length > 100) throw badRequest('Brand search must be 100 characters or fewer.')
    const brandFilter = { status: 'active' }
    if (search) brandFilter.name = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i')
    const [brandDocuments, productCounts] = await Promise.all([
      Brand.find(brandFilter).select('brandId name description logoUrl featured').sort({ featured: -1, name: 1 }).lean(),
      Product.aggregate([
        { $match: { status: 'active' } },
        { $group: {
          _id: { $ifNull: ['$brandId', '$brand'] },
          name: { $first: { $ifNull: ['$brandName', '$brand'] } },
          count: { $sum: 1 },
          views: { $sum: '$views' },
          purchases: { $sum: '$purchases' },
        } },
      ]),
    ])
    const statsById = new Map(productCounts.map((entry) => [String(entry._id), entry]))
    const brands = brandDocuments.map((brand) => {
      const stats = statsById.get(brand.brandId) || {}
      return {
        brandId: brand.brandId,
        name: brand.name,
        description: brand.description,
        logoUrl: brand.logoUrl,
        featured: brand.featured,
        count: stats.count || 0,
        views: stats.views || 0,
        purchases: stats.purchases || 0,
      }
    })
    const registeredIds = new Set(brandDocuments.map((brand) => brand.brandId))
    for (const stats of productCounts) {
      const id = String(stats._id)
      if (registeredIds.has(id) || brandFilter.name) continue
      brands.push({
        brandId: toBrandId(stats.name || id),
        name: stats.name || id,
        description: '',
        logoUrl: '',
        featured: false,
        count: stats.count,
        views: stats.views,
        purchases: stats.purchases,
      })
    }
    brands.sort((first, second) => Number(second.featured) - Number(first.featured)
      || second.count - first.count || first.name.localeCompare(second.name))
    return response.json({
      brands: brands.map((brand) => brand.name),
      brandDetails: brands,
    })
  } catch (error) {
    return next(error)
  }
})

productRouter.get('/offers', async (_request, response, next) => {
  try {
    const now = new Date()
    const offers = await MarketingCampaign.find({
      status: 'active',
      targetSegment: 'all',
      startsAt: { $lte: now },
      $and: [
        { $or: [{ endsAt: null }, { endsAt: { $gt: now } }] },
        { $or: [{ usageLimit: null }, { usageLimit: { $exists: false } }, { $expr: { $lt: ['$usageCount', '$usageLimit'] } }] },
      ],
    }).select('name offerType message couponCode discountPercent startsAt endsAt')
      .sort({ startsAt: -1 })
      .limit(12)
      .lean()
    return response.json({ offers })
  } catch (error) {
    return next(error)
  }
})

productRouter.get('/lookup', async (request, response, next) => {
  try {
    const ids = parseList(request.query.ids)
    if (!ids.length || ids.length > 100) throw badRequest('Provide between 1 and 100 product IDs.')
    const products = await Product.find({ productId: { $in: ids }, status: 'active' }).lean()
    return response.json({ products: products.map(toProduct) })
  } catch (error) {
    return next(error)
  }
})

productRouter.get('/', async (request, response, next) => {
  try {
    const page = Number.parseInt(request.query.page, 10) || 1
    const pageSize = Number.parseInt(request.query.pageSize, 10) || 12
    if (!Number.isInteger(page) || page < 1 || page > 100000
      || !Number.isInteger(pageSize) || pageSize < 1 || pageSize > maxPageSize) {
      throw badRequest(`Page must be positive and pageSize must be between 1 and ${maxPageSize}.`)
    }

    const filter = { status: 'active' }
    const categories = parseList(request.query.category)
    const brands = parseList(request.query.brand)
    if (categories.length) filter.category = { $in: categories }
    if (brands.length) filter.brand = { $in: brands }
    const brandIds = parseList(request.query.brandId)
    if (brandIds.length) filter.brandId = { $in: brandIds }

    const minPrice = parseBound(request.query.minPrice, 'Minimum price')
    const maxPrice = parseBound(request.query.maxPrice, 'Maximum price')
    if (minPrice !== undefined && maxPrice !== undefined && minPrice > maxPrice) {
      throw badRequest('Minimum price cannot exceed maximum price.')
    }
    if (minPrice !== undefined || maxPrice !== undefined) {
      filter.sellingPrice = {}
      if (minPrice !== undefined) filter.sellingPrice.$gte = minPrice
      if (maxPrice !== undefined) filter.sellingPrice.$lte = maxPrice
    }
    if (request.query.minRating !== undefined) {
      const minRating = Number(request.query.minRating)
      if (!Number.isFinite(minRating) || minRating < 0 || minRating > 5) throw badRequest('Rating must be between 0 and 5.')
      filter.rating = { $gte: minRating }
    }
    if (request.query.inStock === 'true') filter.stock = { $gt: 0 }

    const search = typeof request.query.q === 'string' ? request.query.q.trim() : ''
    if (search.length > 100) throw badRequest('Search must be 100 characters or fewer.')
    if (search) {
      const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      filter.$or = [
        { name: new RegExp(escaped, 'i') },
        { brand: new RegExp(escaped, 'i') },
        { brandName: new RegExp(escaped, 'i') },
        { category: new RegExp(escaped, 'i') },
        { tags: new RegExp(escaped, 'i') },
      ]
    }

    const sorters = {
      popular: { purchases: -1, views: -1, likes: -1, cartAdditions: -1, createdAt: -1 },
      bestselling: { purchases: -1, createdAt: -1 },
      'price-asc': { sellingPrice: 1, productId: 1 },
      'price-desc': { sellingPrice: -1, productId: 1 },
      rating: { rating: -1, reviewCount: -1, productId: 1 },
      newest: { createdAt: -1, productId: 1 },
      discount: { originalPrice: -1, sellingPrice: 1 },
    }
    const sort = sorters[request.query.sort || 'popular']
    if (!sort) throw badRequest('Choose a supported product sort order.')

    const [documents, total] = await Promise.all([
      Product.find(filter).sort(sort).skip((page - 1) * pageSize).limit(pageSize).lean(),
      Product.countDocuments(filter),
    ])
    return response.json({
      products: documents.map(toProduct),
      total,
      page,
      pageSize,
      pages: Math.ceil(total / pageSize),
    })
  } catch (error) {
    return next(error)
  }
})

productRouter.get('/:productId', async (request, response, next) => {
  try {
    const product = await Product.findOne({ productId: request.params.productId, status: 'active' }).lean()
    if (!product) return response.status(404).json({ error: 'Product was not found.' })
    return response.json({ product: toProduct(product) })
  } catch (error) {
    return next(error)
  }
})
