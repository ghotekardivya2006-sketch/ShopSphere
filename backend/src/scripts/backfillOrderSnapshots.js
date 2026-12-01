import mongoose from 'mongoose'
import { config, requireServerConfiguration } from '../config/environment.js'
import { Customer } from '../models/Customer.js'
import { ShopOrder } from '../models/ShopOrder.js'

async function backfillOrderSnapshots() {
  requireServerConfiguration()
  await mongoose.connect(config.mongoUri)
  const missingSnapshot = {
    $or: [
      { 'customer.name': { $exists: false } },
      { 'customer.name': null },
      { 'customer.name': '' },
      { 'customer.email': { $exists: false } },
      { 'customer.email': null },
      { 'customer.email': '' },
    ],
  }
  const orders = await ShopOrder.find(missingSnapshot).select('customerId customer.name customer.email').lean()
  let updated = 0
  let withoutAccount = 0

  for (const order of orders) {
    if (!order.customerId) {
      withoutAccount += 1
      continue
    }
    const customer = await Customer.findById(order.customerId).select('name email').lean()
    if (!customer) {
      withoutAccount += 1
      continue
    }
    const set = {}
    if (!order.customer?.name && customer.name) set['customer.name'] = customer.name
    if (!order.customer?.email && customer.email) set['customer.email'] = customer.email
    if (!Object.keys(set).length) continue
    const filter = { _id: order._id }
    if (set['customer.name']) filter['customer.name'] = { $in: [null, ''] }
    if (set['customer.email']) filter['customer.email'] = { $in: [null, ''] }
    const result = await ShopOrder.updateOne(filter, { $set: set })
    updated += result.modifiedCount
  }
  process.stderr.write(`Order snapshot backfill finished. Updated ${updated}; no reliable linked account for ${withoutAccount}. No order records were deleted.\n`)
}

backfillOrderSnapshots()
  .catch((error) => {
    process.stderr.write(`Order snapshot backfill failed: ${error.message}\n`)
    process.exitCode = 1
  })
  .finally(async () => {
    if (mongoose.connection.readyState) await mongoose.disconnect()
  })
