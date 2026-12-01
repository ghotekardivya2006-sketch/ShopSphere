import bcrypt from 'bcryptjs'
import mongoose from 'mongoose'
import { config, requireServerConfiguration } from '../config/environment.js'
import { Owner } from '../models/Owner.js'

async function setupOwner() {
  requireServerConfiguration()
  const name = process.env.OWNER_NAME?.trim() || ''
  const email = process.env.OWNER_EMAIL?.trim().toLowerCase() || ''
  const password = process.env.OWNER_PASSWORD || ''
  if (name.length < 2 || name.length > 100) throw new Error('OWNER_NAME must be between 2 and 100 characters.')
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) throw new Error('OWNER_EMAIL must be a valid email address.')
  if (password.length < 12 || password.length > 128) throw new Error('OWNER_PASSWORD must be between 12 and 128 characters.')

  await mongoose.connect(config.mongoUri)
  if (await Owner.exists({ email })) throw new Error('An owner with OWNER_EMAIL already exists; setup never overwrites existing owner credentials.')
  const passwordHash = await bcrypt.hash(password, 12)
  await Owner.create({ name, email, passwordHash, role: 'owner' })
  process.stderr.write('Initial ShopSphere owner account created. Remove OWNER_PASSWORD from the environment after setup.\n')
}

setupOwner()
  .catch((error) => {
    process.stderr.write(`Owner setup failed: ${error.message}\n`)
    process.exitCode = 1
  })
  .finally(async () => {
    if (mongoose.connection.readyState) await mongoose.disconnect()
  })
