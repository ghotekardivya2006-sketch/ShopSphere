import test from 'node:test'
import assert from 'node:assert/strict'
import { createApp } from '../src/app.js'
import { Product } from '../src/models/Product.js'
import { Brand } from '../src/models/Brand.js'

function startServer(context) {
  const server = createApp().listen(0, '127.0.0.1')
  context.after(() => new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve())
  }))
  return new Promise((resolve) => server.once('listening', () => resolve(`http://127.0.0.1:${server.address().port}`)))
}

test('public product search applies Mongo filters and returns bounded pagination', async (context) => {
  const originalFind = Product.find
  const originalCountDocuments = Product.countDocuments
  let capturedFilter
  let capturedSort
  let capturedSkip
  let capturedLimit
  const now = new Date()
  Product.find = (filter) => {
    capturedFilter = filter
    return {
      sort(value) { capturedSort = value; return this },
      skip(value) { capturedSkip = value; return this },
      limit(value) { capturedLimit = value; return this },
      lean: async () => [{
        productId: 'sony-headphones',
        name: 'Wireless Headphones',
        brand: 'Sony',
        category: 'Electronics',
        description: 'Sample listing.',
        images: ['https://images.unsplash.com/sample.jpg'],
        originalPrice: 2000,
        sellingPrice: 1500,
        rating: 0,
        reviewCount: 0,
        stock: 3,
        sizes: [],
        colours: ['Black'],
        specifications: {},
        tags: ['audio'],
        sampleListing: true,
        views: 2,
        likes: 1,
        wishlistAdditions: 0,
        cartAdditions: 0,
        purchases: 0,
        createdAt: now,
        updatedAt: now,
      }],
    }
  }
  Product.countDocuments = async () => 125
  context.after(() => {
    Product.find = originalFind
    Product.countDocuments = originalCountDocuments
  })

  const origin = await startServer(context)
  const response = await fetch(`${origin}/api/products?page=2&pageSize=10&q=Sony&category=Electronics&brand=Sony,Samsung&minPrice=1000&maxPrice=2000&sort=price-asc`)
  const data = await response.json()

  assert.equal(response.status, 200)
  assert.equal(data.total, 125)
  assert.equal(data.pages, 13)
  assert.equal(data.products[0].id, 'sony-headphones')
  assert.equal(data.products[0].brandName, 'Sony')
  assert.equal(data.products[0].brandId, 'sony')
  assert.equal(data.products[0].discount, 25)
  assert.equal(data.products[0].inStock, true)
  assert.deepEqual(capturedFilter.category, { $in: ['Electronics'] })
  assert.deepEqual(capturedFilter.brand, { $in: ['Sony', 'Samsung'] })
  assert.deepEqual(capturedFilter.sellingPrice, { $gte: 1000, $lte: 2000 })
  assert.deepEqual(capturedFilter.$or[1], { brand: /Sony/i })
  assert.deepEqual(capturedSort, { sellingPrice: 1, productId: 1 })
  assert.equal(capturedSkip, 10)
  assert.equal(capturedLimit, 10)
})

test('brand directory returns active Mongo brands with product counts and brand search', async (context) => {
  const originalBrandFind = Brand.find
  const originalAggregate = Product.aggregate
  let capturedBrandFilter
  Brand.find = (filter) => {
    capturedBrandFilter = filter
    return {
      select() { return this },
      sort() { return this },
      lean: async () => [{
        brandId: 'sony',
        name: 'Sony',
        description: '',
        logoUrl: '',
        featured: true,
      }],
    }
  }
  Product.aggregate = async () => [{
    _id: 'sony',
    name: 'Sony',
    count: 4,
    views: 12,
    purchases: 2,
  }]
  context.after(() => {
    Brand.find = originalBrandFind
    Product.aggregate = originalAggregate
  })

  const origin = await startServer(context)
  const response = await fetch(`${origin}/api/products/brands?q=Son`)
  const data = await response.json()

  assert.equal(response.status, 200)
  assert.equal(capturedBrandFilter.name.test('Sony'), true)
  assert.deepEqual(data.brands, ['Sony'])
  assert.equal(data.brandDetails[0].count, 4)
  assert.equal(data.brandDetails[0].views, 12)
})

test('public product filters reject an inverted price range', async (context) => {
  const origin = await startServer(context)
  const response = await fetch(`${origin}/api/products?minPrice=1000&maxPrice=500`)
  assert.equal(response.status, 400)
  assert.match((await response.json()).error, /minimum price cannot exceed maximum/i)
})
