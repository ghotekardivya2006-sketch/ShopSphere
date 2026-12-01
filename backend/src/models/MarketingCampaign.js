import mongoose from 'mongoose'

export const customerSegmentKeys = [
  'window_shoppers',
  'discount_lovers',
  'premium_buyers',
  'fashion_lovers',
  'loyal_customers',
  'cart_abandoners',
]

const marketingCampaignSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 100 },
  offerType: {
    type: String,
    enum: ['daily_deal', 'flash_sale', 'first_order', 'welcome_coupon', 'referral_rewards', 'festival_sale', 'free_delivery', 'loyalty_rewards', 'wishlist_price_drop', 'limited_time'],
    default: 'limited_time',
    index: true,
  },
  targetSegment: { type: String, enum: ['all', ...customerSegmentKeys], required: true },
  campaignType: { type: String, enum: ['discount', 'loyalty', 'cart_reminder', 'new_product'], required: true },
  message: { type: String, required: true, trim: true, maxlength: 500 },
  couponCode: { type: String, trim: true, uppercase: true, maxlength: 32, default: undefined },
  discountPercent: { type: Number, min: 0, max: 50, default: 0 },
  usageLimit: { type: Number, min: 1, default: null },
  usageCount: { type: Number, min: 0, default: 0 },
  status: { type: String, enum: ['draft', 'active', 'paused'], default: 'draft', index: true },
  startsAt: { type: Date, default: Date.now },
  endsAt: { type: Date, default: null },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Owner', required: true },
}, { timestamps: true })

marketingCampaignSchema.index(
  { couponCode: 1 },
  { unique: true, partialFilterExpression: { couponCode: { $type: 'string' } } },
)

export const MarketingCampaign = mongoose.model('MarketingCampaign', marketingCampaignSchema)
