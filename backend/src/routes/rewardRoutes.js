import { Router } from 'express'
import { requireAuth } from '../middleware/auth.js'
import { Customer } from '../models/Customer.js'
import { MarketingCampaign } from '../models/MarketingCampaign.js'
import { getCustomerSegments } from '../services/adminAnalytics.js'
import { getMembershipLevel } from '../services/loyaltyLogic.js'

export const rewardRouter = Router()

rewardRouter.get('/overview', requireAuth, async (request, response, next) => {
  try {
    const customer = await Customer.findById(request.customerId).select('loyaltyPoints reservedPoints lifetimePoints')
    if (!customer) return response.status(404).json({ error: 'Customer account not found.' })
    const level = getMembershipLevel(customer.lifetimePoints)
    const coupons = []
    const segments = await getCustomerSegments(customer._id)
    const now = new Date()
    const campaigns = await MarketingCampaign.find({
      status: 'active',
      couponCode: { $type: 'string' },
      startsAt: { $lte: now },
      $and: [
        { $or: [{ endsAt: null }, { endsAt: { $gt: now } }] },
        { $or: [{ targetSegment: 'all' }, { targetSegment: { $in: segments } }] },
        { $or: [{ usageLimit: null }, { usageLimit: { $exists: false } }, { $expr: { $lt: ['$usageCount', '$usageLimit'] } }] },
      ],
    }).select('name message couponCode discountPercent endsAt usageLimit usageCount')
      .limit(20)
      .lean()
    coupons.push(...campaigns.map((campaign) => ({
      code: campaign.couponCode,
      discountPercent: campaign.discountPercent,
      description: campaign.message || campaign.name,
    })))
    return response.json({
      pointsBalance: customer.loyaltyPoints,
      reservedPoints: customer.reservedPoints,
      availablePoints: Math.max(0, customer.loyaltyPoints - customer.reservedPoints),
      lifetimePoints: customer.lifetimePoints,
      membershipLevel: level,
      pointsPerHundredRupees: 1,
      coupons,
    })
  } catch (error) {
    return next(error)
  }
})
