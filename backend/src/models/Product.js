import mongoose from 'mongoose'

const productSchema = new mongoose.Schema({
  productId: { type: String, required: true, unique: true, trim: true, lowercase: true, maxlength: 100 },
  name: { type: String, required: true, trim: true, maxlength: 180 },
  brand: { type: String, required: true, trim: true, maxlength: 100, index: true },
  brandName: { type: String, trim: true, maxlength: 100, index: true },
  brandId: { type: String, trim: true, lowercase: true, maxlength: 120, index: true },
  category: { type: String, required: true, trim: true, maxlength: 100, index: true },
  description: { type: String, required: true, trim: true, maxlength: 2000 },
  images: { type: [String], required: true, validate: (value) => value.length > 0 && value.length <= 8 },
  originalPrice: { type: Number, required: true, min: 0 },
  sellingPrice: { type: Number, required: true, min: 0 },
  rating: { type: Number, default: 0, min: 0, max: 5 },
  reviewCount: { type: Number, default: 0, min: 0 },
  stock: { type: Number, required: true, min: 0, default: 0 },
  sizes: { type: [String], default: [] },
  colours: { type: [String], default: [] },
  specifications: { type: mongoose.Schema.Types.Mixed, default: {} },
  tags: { type: [String], default: [] },
  status: { type: String, enum: ['active', 'inactive'], default: 'active', index: true },
  sampleListing: { type: Boolean, default: false },
  views: { type: Number, default: 0, min: 0 },
  likes: { type: Number, default: 0, min: 0 },
  wishlistAdditions: { type: Number, default: 0, min: 0 },
  cartAdditions: { type: Number, default: 0, min: 0 },
  purchases: { type: Number, default: 0, min: 0 },
}, { timestamps: true })

productSchema.index({ status: 1, category: 1, sellingPrice: 1 })
productSchema.index({ status: 1, brand: 1, sellingPrice: 1 })
productSchema.index({ status: 1, brandId: 1, sellingPrice: 1 })
productSchema.index({ status: 1, createdAt: -1 })
productSchema.index({ name: 'text', brand: 'text', description: 'text', tags: 'text' })

export const Product = mongoose.model('Product', productSchema)
