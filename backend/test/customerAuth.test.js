import test from 'node:test'
import assert from 'node:assert/strict'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import mongoose from 'mongoose'
import { createApp } from '../src/app.js'
import { config } from '../src/config/environment.js'
import { Customer } from '../src/models/Customer.js'
import { Product } from '../src/models/Product.js'
import { allProducts } from '../../frontend/src/data/storeData.js'

function queryFor(value) {
  const query = {
    select() { return query },
    lean() { return Promise.resolve(value) },
    then(resolve, reject) { return Promise.resolve(value).then(resolve, reject) },
  }
  return query
}

function startServer(context) {
  const server = createApp().listen(0, '127.0.0.1')
  context.after(() => new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve())
  }))
  return new Promise((resolve) => server.once('listening', () => resolve({
    server,
    origin: `http://127.0.0.1:${server.address().port}`,
  })))
}

test('registration persists a normalized bcrypt account and login reuses that record', async (context) => {
  const originalExists = Customer.exists
  const originalCreate = Customer.create
  const originalFindOne = Customer.findOne
  const records = []
  Customer.exists = async (filter) => records.some((customer) => (
    filter.email instanceof RegExp ? filter.email.test(customer.email) : customer.email === filter.email
  ))
  Customer.create = async (fields) => {
    const now = new Date()
    const customer = {
      ...fields,
      _id: new mongoose.Types.ObjectId(),
      role: 'customer',
      accountStatus: 'active',
      phone: '',
      address: '',
      createdAt: now,
      lastActiveAt: now,
      lastLoginAt: now,
      async save() {},
    }
    records.push(customer)
    return customer
  }
  Customer.findOne = (filter) => queryFor(records.find((customer) => (
    filter.email instanceof RegExp ? filter.email.test(customer.email) : customer.email === filter.email
  )) || null)
  const { origin } = await startServer(context)
  context.after(() => {
    Customer.exists = originalExists
    Customer.create = originalCreate
    Customer.findOne = originalFindOne
  })

  const registration = await fetch(`${origin}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Customer Example', email: '  Customer@Example.test  ', password: 'valid-customer-password' }),
  })
  const registrationData = await registration.json()
  assert.equal(registration.status, 201)
  assert.equal(registrationData.customer.email, 'customer@example.test')
  assert.equal(Object.hasOwn(registrationData.customer, 'passwordHash'), false)
  assert.equal(records.length, 1)
  assert.equal(await bcrypt.compare('valid-customer-password', records[0].passwordHash), true)
  assert.equal(await bcrypt.getRounds(records[0].passwordHash), 12)

  const login = await fetch(`${origin}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: ' CUSTOMER@example.test ', password: 'valid-customer-password' }),
  })
  assert.equal(login.status, 200)
  assert.equal((await login.json()).customer.id, registrationData.customer.id)
  assert.match(login.headers.get('set-cookie') || '', /^shopsphere_session=/)
  assert.equal(records.length, 1)

  const wrongPassword = await fetch(`${origin}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'customer@example.test', password: 'incorrect-password' }),
  })
  assert.equal(wrongPassword.status, 401)
  assert.equal(records.length, 1)

  const unknownAccount = await fetch(`${origin}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'unknown@example.test', password: 'valid-customer-password' }),
  })
  assert.equal(unknownAccount.status, 401)
  assert.deepEqual(await unknownAccount.json(), { error: 'Email or password is incorrect.' })
  assert.equal(records.length, 1)

  const legacyAccount = { ...records[0], _id: new mongoose.Types.ObjectId(), email: 'Legacy@Example.test' }
  records.push(legacyAccount)
  const legacyEmailLogin = await fetch(`${origin}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'legacy@example.test', password: 'valid-customer-password' }),
  })
  assert.equal(legacyEmailLogin.status, 200)
  assert.equal((await legacyEmailLogin.json()).customer.id, String(legacyAccount._id))
  records.pop()

  const duplicate = await fetch(`${origin}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Duplicate', email: 'CUSTOMER@example.test', password: 'valid-customer-password' }),
  })
  assert.equal(duplicate.status, 409)
  assert.equal(records.length, 1)
})

test('customer profile, password, and saved shopping state APIs persist validated fields', async (context) => {
  const originalFindById = Customer.findById
  const originalFindOneAndUpdate = Customer.findOneAndUpdate
  const originalProductCountDocuments = Product.countDocuments
  const customerId = new mongoose.Types.ObjectId()
  const customer = {
    _id: customerId,
    name: 'Customer Example',
    email: 'customer@example.test',
    role: 'customer',
    accountStatus: 'active',
    phone: '',
    address: '',
    createdAt: new Date(),
    lastLoginAt: new Date(),
    lastActiveAt: new Date(),
    passwordHash: await bcrypt.hash('current-customer-password', 4),
    savedCart: [],
    savedWishlist: [],
    recentlyViewedProductIds: [],
    async save() {},
  }
  Customer.findById = () => queryFor(customer)
  Customer.findOneAndUpdate = (_filter, update) => {
    Object.assign(customer, update.$set)
    return queryFor(customer)
  }
  Product.countDocuments = async ({ productId }) => productId?.$in?.filter((id) => allProducts.some((product) => product.id === id)).length || 0
  const { origin } = await startServer(context)
  context.after(() => {
    Customer.findById = originalFindById
    Customer.findOneAndUpdate = originalFindOneAndUpdate
    Product.countDocuments = originalProductCountDocuments
  })
  const token = jwt.sign({ sub: String(customerId) }, config.jwtSecret, { expiresIn: '1h' })
  const headers = { Cookie: `shopsphere_session=${token}`, 'Content-Type': 'application/json' }

  const profile = await fetch(`${origin}/api/auth/profile`, { headers })
  const profileData = await profile.json()
  assert.equal(profile.status, 200)
  assert.equal(profileData.profile.email, customer.email)
  assert.equal(Object.hasOwn(profileData.profile, 'passwordHash'), false)

  const update = await fetch(`${origin}/api/auth/profile`, {
    method: 'PATCH',
    headers,
    body: JSON.stringify({ name: 'Updated Customer', phone: '+1 555 234 5678', address: '14 Market Street, Apt 2' }),
  })
  assert.equal(update.status, 200)
  assert.equal(customer.name, 'Updated Customer')
  assert.equal(customer.phone, '+1 555 234 5678')
  assert.equal(customer.address, '14 Market Street, Apt 2')

  const emailChange = await fetch(`${origin}/api/auth/profile`, {
    method: 'PATCH',
    headers,
    body: JSON.stringify({ email: 'other@example.test' }),
  })
  assert.equal(emailChange.status, 400)
  assert.equal(customer.email, 'customer@example.test')

  const productId = allProducts[0].id
  const saveShoppingState = await fetch(`${origin}/api/auth/store-state`, {
    method: 'PUT',
    headers,
    body: JSON.stringify({
      cart: [{ productId, quantity: 2 }],
      wishlist: [productId],
      recentlyViewed: [productId],
    }),
  })
  assert.equal(saveShoppingState.status, 200)
  assert.deepEqual(customer.savedCart, [{ productId, quantity: 2 }])
  assert.deepEqual(customer.savedWishlist, [productId])
  assert.deepEqual(customer.recentlyViewedProductIds, [productId])

  const invalidState = await fetch(`${origin}/api/auth/store-state`, {
    method: 'PUT',
    headers,
    body: JSON.stringify({ cart: [{ productId: 'not-a-product', quantity: 1 }], wishlist: [], recentlyViewed: [] }),
  })
  assert.equal(invalidState.status, 400)

  const changePassword = await fetch(`${origin}/api/auth/change-password`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ currentPassword: 'current-customer-password', newPassword: 'new-customer-password' }),
  })
  assert.equal(changePassword.status, 200)
  assert.equal(await bcrypt.compare('new-customer-password', customer.passwordHash), true)
})
