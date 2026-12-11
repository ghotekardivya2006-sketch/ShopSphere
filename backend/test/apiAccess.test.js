import test from 'node:test'
import assert from 'node:assert/strict'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import mongoose from 'mongoose'
import { createApp } from '../src/app.js'
import { config } from '../src/config/environment.js'
import { Owner } from '../src/models/Owner.js'
import { Product } from '../src/models/Product.js'
import { Brand } from '../src/models/Brand.js'
import { ShopOrder } from '../src/models/ShopOrder.js'
import {
  ownerSessionCookieName,
  requireOwner,
  setOwnerSessionCookie,
} from '../src/middleware/ownerAuth.js'

test('health endpoint reports database readiness without a customer session', async (context) => {
  const server = createApp().listen(0, '127.0.0.1')
  context.after(() => new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve())
  }))
  await new Promise((resolve) => server.once('listening', resolve))
  const response = await fetch(`http://127.0.0.1:${server.address().port}/api/health`)

  assert.equal(response.status, 503)
  assert.deepEqual(await response.json(), { status: 'unavailable', database: 'disconnected' })
})

test('JSON API requests accept normal payloads and reject bodies above the bounded limit', async (context) => {
  const server = createApp().listen(0, '127.0.0.1')
  context.after(() => new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve())
  }))
  await new Promise((resolve) => server.once('listening', resolve))
  const origin = `http://127.0.0.1:${server.address().port}`

  const normal = await fetch(`${origin}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'a'.repeat(300), padding: 'x'.repeat(24 * 1024) }),
  })
  assert.equal(normal.status, 401)

  const oversized = await fetch(`${origin}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'a'.repeat(70 * 1024) }),
  })
  assert.equal(oversized.status, 413)
  assert.deepEqual(await oversized.json(), { error: 'Request body exceeds the allowed size.' })
})

test('orders and reward data require an authenticated customer', async (context) => {
  const server = createApp().listen(0, '127.0.0.1')
  context.after(() => new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve())
  }))
  await new Promise((resolve) => server.once('listening', resolve))
  const origin = `http://127.0.0.1:${server.address().port}`

  const [orders, rewards, payment, demoResult] = await Promise.all([
    fetch(`${origin}/api/orders`),
    fetch(`${origin}/api/rewards/overview`),
    fetch(`${origin}/api/payments/order`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }),
    fetch(`${origin}/api/payments/not-an-order/demo-result`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ outcome: 'success' }) }),
  ])
  assert.equal(orders.status, 401)
  assert.equal(rewards.status, 401)
  assert.equal(payment.status, 401)
  assert.equal(demoResult.status, 401)
})

test('all admin APIs reject unauthenticated requests', async (context) => {
  const server = createApp().listen(0, '127.0.0.1')
  context.after(() => new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve())
  }))
  await new Promise((resolve) => server.once('listening', resolve))
  const origin = `http://127.0.0.1:${server.address().port}`
  const paths = [
    '/api/admin/overview',
    '/api/admin/activity',
    '/api/admin/customers',
    '/api/admin/products',
    '/api/admin/catalogue',
    '/api/admin/catalogue/summary',
    '/api/admin/brands',
    '/api/admin/brands/analytics',
    '/api/admin/orders',
    '/api/admin/feedback',
    '/api/admin/campaigns',
    '/api/admin/exports/activity',
  ]
  const responses = await Promise.all(paths.map((path) => fetch(`${origin}${path}`)))
  assert.deepEqual(responses.map((response) => response.status), paths.map(() => 401))
})

test('customer JWT cookies cannot access owner or admin endpoints', async (context) => {
  const server = createApp().listen(0, '127.0.0.1')
  context.after(() => new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve())
  }))
  await new Promise((resolve) => server.once('listening', resolve))
  const customerToken = jwt.sign({ sub: 'customer-record' }, config.jwtSecret, { expiresIn: '1h' })
  const response = await fetch(`http://127.0.0.1:${server.address().port}/api/admin/overview`, {
    headers: { Cookie: `shopsphere_session=${customerToken}` },
  })
  const ownerSession = await fetch(`http://127.0.0.1:${server.address().port}/api/owner/auth/me`, {
    headers: { Cookie: `shopsphere_session=${customerToken}` },
  })
  const registration = await fetch(`http://127.0.0.1:${server.address().port}/api/owner/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{}',
  })
  assert.equal(response.status, 401)
  assert.equal(ownerSession.status, 401)
  assert.equal(registration.status, 404)
})

test('owner login verifies a stored bcrypt hash and manages its separate session', async (context) => {
  const originalFindOne = Owner.findOne
  const originalFindById = Owner.findById
  const ownerId = '507f1f77bcf86cd799439011'
  const owner = {
    _id: ownerId,
    name: 'Shop Owner',
    email: 'owner@example.test',
    role: 'owner',
    passwordHash: await bcrypt.hash('test-owner-password', 4),
    async save() {},
  }
  Owner.findOne = () => ({ select: async () => owner })
  Owner.findById = () => ({ select: async () => owner })
  const server = createApp().listen(0, '127.0.0.1')
  context.after(() => new Promise((resolve, reject) => {
    Owner.findOne = originalFindOne
    Owner.findById = originalFindById
    server.close((error) => error ? reject(error) : resolve())
  }))
  await new Promise((resolve) => server.once('listening', resolve))
  const origin = `http://127.0.0.1:${server.address().port}`
  const login = await fetch(`${origin}/api/owner/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: owner.email, password: 'test-owner-password' }),
  })

  const sessionCookie = login.headers.get('set-cookie')?.split(';')[0]
  assert.equal(login.status, 200)
  assert.equal((await login.json()).owner.role, 'owner')
  assert.match(sessionCookie || '', /^shopsphere_owner_session=/)

  const session = await fetch(`${origin}/api/owner/auth/me`, { headers: { Cookie: sessionCookie } })
  assert.equal(session.status, 200)
  assert.equal((await session.json()).owner.email, owner.email)

  const logout = await fetch(`${origin}/api/owner/auth/logout`, {
    method: 'POST',
    headers: { Cookie: sessionCookie },
  })
  assert.equal(logout.status, 204)
})

test('brand creation is owner-only and persists a normalized brand identity', async (context) => {
  const originalOwnerFindOne = Owner.findOne
  const originalOwnerFindById = Owner.findById
  const originalBrandCreate = Brand.create
  const originalBrandFind = Brand.find
  const originalProductAggregate = Product.aggregate
  const originalOrderFind = ShopOrder.find
  const ownerId = '507f1f77bcf86cd799439012'
  const owner = {
    _id: ownerId,
    name: 'Shop Owner',
    email: 'owner@example.test',
    role: 'owner',
    passwordHash: await bcrypt.hash('test-owner-password', 4),
    async save() {},
  }
  Owner.findOne = () => ({ select: async () => owner })
  Owner.findById = () => ({ select: async () => owner })
  Brand.create = async (values) => ({ _id: 'brand-record', ...values })
  Brand.find = () => ({
    sort() { return this },
    lean: async () => [{ brandId: 'l-oreal', name: 'L’Oréal', description: 'Beauty brand', logoUrl: '', featured: true, status: 'active' }],
  })
  Product.aggregate = async () => [{ _id: 'l-oreal', name: 'L’Oréal', products: 2, views: 17, likes: 3, purchases: 99 }]
  ShopOrder.find = () => ({
    select() { return this },
    lean: async () => [{ total: 350, items: [{ brand: 'L’Oréal', priceInRupees: 100, quantity: 2 }, { brand: 'L’Oréal', priceInRupees: 150, quantity: 1 }] }],
  })
  const server = createApp().listen(0, '127.0.0.1')
  context.after(() => new Promise((resolve, reject) => {
    Owner.findOne = originalOwnerFindOne
    Owner.findById = originalOwnerFindById
    Brand.create = originalBrandCreate
    Brand.find = originalBrandFind
    Product.aggregate = originalProductAggregate
    ShopOrder.find = originalOrderFind
    server.close((error) => error ? reject(error) : resolve())
  }))
  await new Promise((resolve) => server.once('listening', resolve))
  const origin = `http://127.0.0.1:${server.address().port}`
  const login = await fetch(`${origin}/api/owner/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: owner.email, password: 'test-owner-password' }),
  })
  const ownerCookie = login.headers.get('set-cookie')?.split(';')[0]
  assert.equal(login.status, 200)

  const created = await fetch(`${origin}/api/admin/brands`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: ownerCookie },
    body: JSON.stringify({ name: 'L’Oréal', description: 'Beauty brand', logoUrl: '', featured: true }),
  })
  const unauthenticated = await fetch(`${origin}/api/admin/brands`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Untrusted Brand' }),
  })
  const analyticsResponse = await fetch(`${origin}/api/admin/brands/analytics`, { headers: { Cookie: ownerCookie } })
  const data = await created.json()
  const analytics = await analyticsResponse.json()

  assert.equal(created.status, 201)
  assert.equal(data.brand.brandId, 'l-oreal')
  assert.equal(data.brand.name, 'L’Oréal')
  assert.equal(unauthenticated.status, 401)
  assert.equal(analyticsResponse.status, 200)
  assert.equal(analytics.mostViewed[0].views, 17)
  assert.equal(analytics.mostPurchased[0].purchases, 3)
  assert.equal(analytics.brands[0].revenue, 350)
})

test('owner can rename and safely archive a brand while preserving linked catalogue records', async (context) => {
  const originalOwnerFindOne = Owner.findOne
  const originalOwnerFindById = Owner.findById
  const originalBrandFindOne = Brand.findOne
  const originalBrandExists = Brand.exists
  const originalProductUpdateMany = Product.updateMany
  const originalProductCountDocuments = Product.countDocuments
  const ownerId = '507f1f77bcf86cd799439013'
  const owner = {
    _id: ownerId,
    name: 'Shop Owner',
    email: 'owner@example.test',
    role: 'owner',
    passwordHash: await bcrypt.hash('test-owner-password', 4),
    async save() {},
  }
  const brand = {
    _id: 'brand-record',
    brandId: 'old-brand',
    name: 'Old Brand',
    description: '',
    logoUrl: '',
    featured: false,
    status: 'active',
    async save() { return this },
  }
  let productUpdate
  Owner.findOne = () => ({ select: async () => owner })
  Owner.findById = () => ({ select: async () => owner })
  Brand.findOne = async ({ brandId }) => brandId === brand.brandId ? brand : null
  Brand.exists = async () => false
  Product.updateMany = async (_filter, update) => { productUpdate = update; return { modifiedCount: 2 } }
  Product.countDocuments = async () => 0
  const server = createApp().listen(0, '127.0.0.1')
  context.after(() => new Promise((resolve, reject) => {
    Owner.findOne = originalOwnerFindOne
    Owner.findById = originalOwnerFindById
    Brand.findOne = originalBrandFindOne
    Brand.exists = originalBrandExists
    Product.updateMany = originalProductUpdateMany
    Product.countDocuments = originalProductCountDocuments
    server.close((error) => error ? reject(error) : resolve())
  }))
  await new Promise((resolve) => server.once('listening', resolve))
  const origin = `http://127.0.0.1:${server.address().port}`
  const login = await fetch(`${origin}/api/owner/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: owner.email, password: 'test-owner-password' }),
  })
  const ownerCookie = login.headers.get('set-cookie')?.split(';')[0]
  const rename = await fetch(`${origin}/api/admin/brands/old-brand`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Cookie: ownerCookie },
    body: JSON.stringify({ name: 'New Brand' }),
  })
  const renamedData = await rename.json()
  assert.equal(rename.status, 200)
  assert.equal(renamedData.brand.brandId, 'new-brand')
  assert.deepEqual(productUpdate.$set, { brand: 'New Brand', brandName: 'New Brand', brandId: 'new-brand' })

  const deletion = await fetch(`${origin}/api/admin/brands/new-brand`, {
    method: 'DELETE',
    headers: { Cookie: ownerCookie },
  })
  const deletedData = await deletion.json()
  assert.equal(deletion.status, 200)
  assert.equal(deletedData.brand.status, 'inactive')
})

test('review lookup rejects unknown catalogue products without exposing a write endpoint', async (context) => {
  const originalProductExists = Product.exists
  Product.exists = async () => false
  const server = createApp().listen(0, '127.0.0.1')
  context.after(() => new Promise((resolve, reject) => {
    Product.exists = originalProductExists
    server.close((error) => error ? reject(error) : resolve())
  }))
  await new Promise((resolve) => server.once('listening', resolve))
  const origin = `http://127.0.0.1:${server.address().port}`

  const [unknownProduct, unauthenticatedSubmission] = await Promise.all([
    fetch(`${origin}/api/reviews/product/not-a-catalogue-item`),
    fetch(`${origin}/api/reviews`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ productId: 'headphones', rating: 5, title: 'Excellent', comment: 'Works exactly as expected.' }),
    }),
  ])
  assert.equal(unknownProduct.status, 404)
  assert.equal(unauthenticatedSubmission.status, 401)
})

test('anonymous activity is rejected until the consent cookie is verified', async (context) => {
  const server = createApp().listen(0, '127.0.0.1')
  context.after(() => new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve())
  }))
  await new Promise((resolve) => server.once('listening', resolve))
  const response = await fetch(`http://127.0.0.1:${server.address().port}/api/activity/events`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      sessionId: '4bf9e4cb-23a5-4e16-a4cf-f98b1e358201',
      events: [{ eventType: 'product_viewed', productId: 'headphones', page: '/products/headphones' }],
    }),
  })
  assert.equal(response.status, 403)
})

test('customers cannot submit server-owned purchase activity', async (context) => {
  const server = createApp().listen(0, '127.0.0.1')
  context.after(() => new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve())
  }))
  await new Promise((resolve) => server.once('listening', resolve))
  const sessionId = '4bf9e4cb-23a5-4e16-a4cf-f98b1e358201'
  const consent = jwt.sign({ purpose: 'anonymous-analytics-consent', sessionId }, config.jwtSecret, { expiresIn: '1h' })
  const response = await fetch(`http://127.0.0.1:${server.address().port}/api/activity/events`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Cookie: `shopsphere_analytics_consent=${consent}`,
    },
    body: JSON.stringify({
      sessionId,
      events: [{ eventType: 'product_purchased', productId: 'headphones' }],
    }),
  })

  assert.equal(response.status, 400)
})

test('owner authorization requires the persisted owner role', async () => {
  const originalFindById = Owner.findById
  const ownerId = '507f1f77bcf86cd799439011'
  let responseStatus = 0
  let responseBody
  let continued = false
  const cookies = {}
  const response = {
    cookie(name, value) { cookies[name] = value; return this },
    status(status) { responseStatus = status; return this },
    json(body) { responseBody = body; return this },
  }
  try {
    setOwnerSessionCookie(response, ownerId)
    Owner.findById = () => ({ select: async () => ({ _id: ownerId, role: 'customer' }) })
    await requireOwner({ cookies }, response, () => { continued = true })
    assert.equal(responseStatus, 401)
    assert.equal(responseBody.error, 'Owner account is no longer available.')
    assert.equal(continued, false)

    Owner.findById = () => ({ select: async () => ({ _id: ownerId, name: 'Owner', email: 'owner@example.test', role: 'owner' }) })
    await requireOwner({ cookies }, response, () => { continued = true })
    assert.equal(continued, true)
  } finally {
    Owner.findById = originalFindById
  }
})
