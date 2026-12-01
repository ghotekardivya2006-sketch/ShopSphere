import test from 'node:test'
import assert from 'node:assert/strict'
import {
  calculateOrderQuote,
  resolveDemoPaymentOutcome,
} from '../src/services/paymentLogic.js'
import { getMembershipLevel } from '../src/services/loyaltyLogic.js'
import { resolveOrderCustomerSnapshot } from '../src/services/orderSnapshot.js'

test('order quote applies product savings, one coupon, point redemption and earned points', () => {
  const quote = calculateOrderQuote([
    { priceInRupees: 1299, originalPriceInRupees: 1624, quantity: 2 },
  ], 20, 100)

  assert.deepEqual(quote, {
    subtotal: 2598,
    originalSubtotal: 3248,
    productDiscount: 650,
    discount: 1270,
    couponDiscount: 520,
    deliveryCharges: 0,
    pointsRedeemed: 100,
    total: 1978,
    amountInPaise: 197800,
    pointsEarned: 19,
  })
})

test('order quote rejects redemption beyond the payable amount', () => {
  assert.throws(() => calculateOrderQuote([
    { priceInRupees: 100, originalPriceInRupees: 100, quantity: 1 },
  ], 20, 81), /cannot reduce an order below zero/)
})

test('demo payment outcomes only transition orders awaiting payment', () => {
  assert.equal(resolveDemoPaymentOutcome('created', 'success'), 'paid')
  assert.equal(resolveDemoPaymentOutcome('created', 'failure'), 'failed')
  assert.throws(() => resolveDemoPaymentOutcome('failed', 'success'), /awaiting demo payment/)
  assert.throws(() => resolveDemoPaymentOutcome('paid', 'failure'), /awaiting demo payment/)
  assert.throws(() => resolveDemoPaymentOutcome('created', 'pending'), /simulated success or failure/)
})

test('membership thresholds use lifetime earned points rather than spendable balance', () => {
  assert.equal(getMembershipLevel(0), 'Silver')
  assert.equal(getMembershipLevel(500), 'Gold')
  assert.equal(getMembershipLevel(1500), 'Platinum')
})

test('order snapshots use account name/email and validate supplied delivery details', () => {
  assert.deepEqual(resolveOrderCustomerSnapshot(
    { name: 'Account Name', email: 'ACCOUNT@example.com' },
    { name: 'Tampered Name', email: 'tampered@example.com', phone: '1234567890', address: '10 Main Street' },
  ), {
    name: 'Account Name',
    email: 'account@example.com',
    phone: '1234567890',
    address: '10 Main Street',
  })
  assert.throws(() => resolveOrderCustomerSnapshot(
    { name: 'Account Name', email: 'account@example.com' },
    { phone: '123', address: 'short' },
  ), /valid phone number and delivery address/)
})
