import mongoose from 'mongoose'

export const activityEventTypes = [
  'site_visited',
  'product_viewed',
  'product_clicked',
  'product_searched',
  'category_viewed',
  'product_liked',
  'wishlist_added',
  'wishlist_removed',
  'cart_added',
  'cart_removed',
  'checkout_started',
  'product_purchased',
  'order_placed',
  'product_reviewed',
  'cart_abandoned',
]

const activityEventSchema = new mongoose.Schema({
  customerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer', index: true },
  anonymousSessionId: { type: String, minlength: 36, maxlength: 36, index: true },
  customerName: { type: String, default: '', maxlength: 100 },
  customerEmail: { type: String, default: '', maxlength: 254 },
  eventType: { type: String, enum: activityEventTypes, required: true, index: true },
  productId: { type: String, default: '', maxlength: 80 },
  productName: { type: String, default: '', maxlength: 160 },
  brand: { type: String, default: '', maxlength: 100 },
  category: { type: String, default: '', maxlength: 80 },
  page: { type: String, default: '', maxlength: 240 },
  searchQuery: { type: String, default: '', maxlength: 100 },
  groupId: { type: String, default: '', maxlength: 36 },
  occurredAt: { type: Date, default: Date.now, index: true },
  expiresAt: { type: Date, required: true },
  dedupeKey: { type: String, default: undefined },
}, { timestamps: true })

activityEventSchema.pre('validate', function validateIdentity() {
  const hasCustomer = Boolean(this.customerId)
  const hasAnonymousSession = Boolean(this.anonymousSessionId)
  if (hasCustomer === hasAnonymousSession) {
    this.invalidate('customerId', 'Exactly one customer or anonymous session identifier is required.')
  }
})

activityEventSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 })
activityEventSchema.index({ dedupeKey: 1 }, { unique: true, sparse: true })
activityEventSchema.index({ productId: 1, eventType: 1, occurredAt: -1 })
activityEventSchema.index({ customerId: 1, occurredAt: -1 })

export const ActivityEvent = mongoose.model('ActivityEvent', activityEventSchema)
