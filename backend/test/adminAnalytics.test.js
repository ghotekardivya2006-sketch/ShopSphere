import test from 'node:test'
import assert from 'node:assert/strict'
import { buildCustomerSummary, classifyCustomer, countAbandonedCarts, countReturningCustomers, resolveDateRange } from '../src/services/adminAnalytics.js'
import { toCsv } from '../src/services/csv.js'

test('rule-based customer segments use paid order and retained activity signals', () => {
  const paidOrders = [
    { total: 15000, subtotal: 18000, originalSubtotal: 20000, productDiscount: 3000, couponDiscount: 2000, items: [{ category: 'Fashion', priceInRupees: 12000, quantity: 1 }] },
    { total: 12000, subtotal: 15000, originalSubtotal: 16000, productDiscount: 2500, couponDiscount: 1500, items: [{ category: 'Fashion', priceInRupees: 10000, quantity: 1 }] },
    { total: 9000, subtotal: 10000, originalSubtotal: 12000, productDiscount: 2500, couponDiscount: 1500, items: [{ category: 'Fashion', priceInRupees: 9000, quantity: 1 }] },
  ]
  const events = [{ eventType: 'cart_abandoned', category: 'Fashion' }]
  const segments = classifyCustomer({ paidOrders, events })

  assert.deepEqual(segments.sort(), ['cart_abandoners', 'discount_lovers', 'fashion_lovers', 'loyal_customers', 'premium_buyers'].sort())
  assert.deepEqual(classifyCustomer({ events: [{ eventType: 'product_viewed' }] }), ['window_shoppers'])
})

test('customer summaries expose preferences without password data and resolve wishlist state', () => {
  const customer = {
    _id: 'customer-1',
    name: 'Sample Customer',
    email: 'sample@example.test',
    passwordHash: 'never-export-this',
    createdAt: new Date('2026-01-01T00:00:00Z'),
    lastActiveAt: new Date('2026-02-01T00:00:00Z'),
  }
  const events = [
    { eventType: 'product_liked', productId: 'headphones', productName: 'Wireless Headphones', brand: 'Sony', category: 'Electronics', occurredAt: new Date('2026-01-01T00:00:00Z') },
    { eventType: 'wishlist_added', productId: 'headphones', productName: 'Wireless Headphones', brand: 'Sony', category: 'Electronics', occurredAt: new Date('2026-01-01T00:00:00Z') },
    { eventType: 'wishlist_removed', productId: 'headphones', productName: 'Wireless Headphones', brand: 'Sony', category: 'Electronics', occurredAt: new Date('2026-01-02T00:00:00Z') },
    { eventType: 'wishlist_added', productId: 'watch', productName: 'Classic Watch', brand: 'Fastrack', category: 'Watches', occurredAt: new Date('2026-01-03T00:00:00Z') },
    { eventType: 'product_viewed', productId: 'headphones', productName: 'Wireless Headphones', brand: 'Sony', category: 'Electronics', occurredAt: new Date('2026-01-04T00:00:00Z') },
  ]
  const summary = buildCustomerSummary(customer, [], events)

  assert.equal(summary.email, customer.email)
  assert.equal(summary.productViews, 1)
  assert.equal(summary.productLikes, 1)
  assert.equal(summary.wishlistAdditions, 2)
  assert.equal(summary.totalPurchases, 0)
  assert.deepEqual(summary.wishlistProducts.map((product) => product.id), ['watch'])
  assert.equal(summary.recentlyViewed[0].id, 'headphones')
  assert.equal(Object.hasOwn(summary, 'passwordHash'), false)
})

test('date range parsing rejects malformed and backwards custom dates', () => {
  assert.throws(() => resolveDateRange({ range: 'custom', from: '2026-02-31', to: '2026-03-01' }), /date range is invalid/i)
  assert.throws(() => resolveDateRange({ range: 'custom', from: '2026-03-02', to: '2026-03-01' }), /date range is invalid/i)
})

test('returning customers require a paid order before the selected period', () => {
  assert.equal(countReturningCustomers([
    { customerId: 'repeat-customer' },
    { customerId: 'new-customer' },
    { customerId: 'repeat-customer' },
  ], ['repeat-customer']), 1)
})

test('abandoned cart totals count grouped product events as one cart', () => {
  assert.equal(countAbandonedCarts([
    { eventType: 'cart_abandoned', groupId: 'cart-group' },
    { eventType: 'cart_abandoned', groupId: 'cart-group' },
    { eventType: 'cart_abandoned', groupId: 'second-cart' },
    { eventType: 'product_viewed', groupId: 'ignored' },
  ]), 2)
})

test('CSV export neutralizes formula-leading content and quotes delimiters', () => {
  assert.equal(toCsv([{ name: '=HYPERLINK("https://example.test")', email: 'a,b@example.test' }], [
    { label: 'Name', value: (row) => row.name },
    { label: 'Email', value: (row) => row.email },
  ]), '"Name","Email"\r\n"\'=HYPERLINK(""https://example.test"")","a,b@example.test"')
})
