import mongoose from 'mongoose'

const productReviewSchema = new mongoose.Schema({
  customerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer', required: true, index: true },
  productId: { type: String, required: true, maxlength: 80, index: true },
  customerName: { type: String, required: true, maxlength: 100 },
  rating: { type: Number, required: true, min: 1, max: 5, validate: Number.isInteger },
  title: { type: String, required: true, trim: true, minlength: 3, maxlength: 120 },
  comment: { type: String, required: true, trim: true, minlength: 5, maxlength: 2000 },
}, { timestamps: true })

productReviewSchema.index({ customerId: 1, productId: 1 }, { unique: true })
productReviewSchema.index({ productId: 1, rating: 1, createdAt: -1 })

export const ProductReview = mongoose.model('ProductReview', productReviewSchema)
