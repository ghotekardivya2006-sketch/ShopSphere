import mongoose from 'mongoose'

const brandSchema = new mongoose.Schema({
  brandId: { type: String, required: true, unique: true, trim: true, lowercase: true, maxlength: 120 },
  name: { type: String, required: true, unique: true, trim: true, maxlength: 100 },
  description: { type: String, trim: true, maxlength: 500, default: '' },
  logoUrl: { type: String, trim: true, maxlength: 1000, default: '' },
  featured: { type: Boolean, default: false },
  status: { type: String, enum: ['active', 'inactive'], default: 'active', index: true },
}, { timestamps: true })

brandSchema.index({ status: 1, featured: -1, name: 1 })

export const Brand = mongoose.model('Brand', brandSchema)
