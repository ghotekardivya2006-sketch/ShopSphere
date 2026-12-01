import bcrypt from 'bcryptjs'
import mongoose from 'mongoose'
import { config, requireServerConfiguration } from '../config/environment.js'
import { Owner } from '../models/Owner.js'

async function resetOwnerPassword() {
  requireServerConfiguration()
  const email = process.env.OWNER_EMAIL?.trim().toLowerCase() || ''
  const password = process.env.OWNER_PASSWORD || ''
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
    throw new Error('OWNER_EMAIL must be a valid email address.')
  }
  if (password.length < 12 || password.length > 128) {
    throw new Error('OWNER_PASSWORD must be between 12 and 128 characters.')
  }

  await mongoose.connect(config.mongoUri)
  const owner = await Owner.findOne({ email })
  if (!owner) throw new Error('No owner account matches OWNER_EMAIL. Use npm run owner:setup for initial setup.')
  owner.passwordHash = await bcrypt.hash(password, 12)
  await owner.save()
  process.stderr.write('Owner password updated. Remove OWNER_PASSWORD from the environment after reset.\n')
}

resetOwnerPassword()
  .catch((error) => {
    process.stderr.write(`Owner password reset failed: ${error.message}\n`)
    process.exitCode = 1
  })
  .finally(async () => {
    if (mongoose.connection.readyState) await mongoose.disconnect()
  })
