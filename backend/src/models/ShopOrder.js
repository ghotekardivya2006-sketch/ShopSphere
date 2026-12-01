import mongoose from 'mongoose'

const orderItemSchema = new mongoose.Schema({
  productId: { type: String, required: true },
  name: { type: String, required: true },
  brand: { type: String, required: true },
  category: { type: String, required: true },
  image: { type: String, required: true },
  quantity: { type: Number, required: true, min: 1 },
  priceInRupees: { type: Number, required: true, min: 0 },
  originalPriceInRupees: { type: Number, required: true, min: 0 },
}, { _id: false })

const shopOrderSchema = new mongoose.Schema({
  customerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer', required: true, index: true },
  idempotencyKey: { type: String, required: true },
  paymentMethod: { type: String, enum: ['demo_online', 'cod'], required: true, index: true },
  demoTransactionId: { type: String, unique: true, sparse: true },
  currency: { type: String, enum: ['INR'], default: 'INR', required: true },
  paymentStatus: { type: String, enum: ['created', 'pending', 'paid', 'failed', 'cancelled'], default: 'created', index: true },
  orderStatus: { type: String, enum: ['Placed', 'Processing', 'Shipped', 'Delivered'], default: 'Placed' },
  customer: {
    name: { type: String, required: true },
    email: { type: String, required: true },
    phone: { type: String, required: true },
    address: { type: String, required: true },
  },
  items: { type: [orderItemSchema], required: true },
  subtotal: { type: Number, required: true },
  originalSubtotal: { type: Number, required: true },
  productDiscount: { type: Number, required: true },
  discount: { type: Number, default: 0, min: 0 },
  couponCode: { type: String, default: '' },
  couponCampaignId: { type: mongoose.Schema.Types.ObjectId, ref: 'MarketingCampaign', default: null },
  couponDiscount: { type: Number, default: 0 },
  deliveryCharges: { type: Number, default: 0, min: 0 },
  pointsRedeemed: { type: Number, default: 0 },
  pointsEarned: { type: Number, default: 0 },
  total: { type: Number, required: true },
  amountInPaise: { type: Number, required: true, min: 1 },
  failureReason: { type: String, default: '' },
  inventoryReserved: { type: Boolean, default: true },
  paidAt: { type: Date, default: null },
}, { timestamps: true })

shopOrderSchema.index({ customerId: 1, idempotencyKey: 1 }, { unique: true })
shopOrderSchema.index({ paymentStatus: 1, paidAt: -1 })
shopOrderSchema.index({ customerId: 1, paymentStatus: 1, paidAt: -1 })

export const ShopOrder = mongoose.model('ShopOrder', shopOrderSchema)
