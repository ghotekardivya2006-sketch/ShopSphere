import mongoose from 'mongoose'

const ownerSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 100 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 254 },
  passwordHash: { type: String, required: true, select: false },
  role: { type: String, enum: ['owner'], default: 'owner', required: true, immutable: true },
  lastLoginAt: { type: Date, default: null },
}, { timestamps: true })

export const Owner = mongoose.model('Owner', ownerSchema)
