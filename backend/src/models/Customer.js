import mongoose from 'mongoose'

const savedCartItemSchema = new mongoose.Schema({
  productId: { type: String, required: true, maxlength: 80 },
  quantity: { type: Number, required: true, min: 1, max: 10 },
}, { _id: false })

const customerSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 100 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 254 },
  passwordHash: { type: String, required: true, select: false },
  role: { type: String, enum: ['customer', 'admin'], default: 'customer', required: true, index: true },
  accountStatus: { type: String, enum: ['active', 'suspended'], default: 'active', required: true, index: true },
  phone: { type: String, default: '', trim: true, maxlength: 18 },
  address: { type: String, default: '', trim: true, maxlength: 500 },
  lastLoginAt: { type: Date, default: null },
  savedCart: { type: [savedCartItemSchema], default: [] },
  savedWishlist: { type: [String], default: [] },
  recentlyViewedProductIds: { type: [String], default: [] },
  analyticsConsent: { type: Boolean, default: false },
  analyticsConsentUpdatedAt: { type: Date, default: null },
  lastActiveAt: { type: Date, default: Date.now },
  loyaltyPoints: { type: Number, default: 0, min: 0 },
  reservedPoints: { type: Number, default: 0, min: 0 },
  lifetimePoints: { type: Number, default: 0, min: 0 },
  creditedOrderIds: { type: [String], default: [] },
  redeemedOrderIds: { type: [String], default: [] },
  releasedOrderIds: { type: [String], default: [] },
}, { timestamps: true })

customerSchema.index({ role: 1, createdAt: -1 })

export const Customer = mongoose.model('Customer', customerSchema)
