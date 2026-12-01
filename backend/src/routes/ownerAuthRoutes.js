import { Router } from 'express'
import bcrypt from 'bcryptjs'
import { Owner } from '../models/Owner.js'
import {
  ownerSessionCookieName,
  ownerSessionCookieOptions,
  requireOwner,
  setOwnerSessionCookie,
} from '../middleware/ownerAuth.js'

export const ownerAuthRouter = Router()

function publicOwner(owner) {
  return { id: String(owner._id), name: owner.name, email: owner.email, role: owner.role }
}

ownerAuthRouter.post('/login', async (request, response, next) => {
  try {
    const email = typeof request.body?.email === 'string' ? request.body.email.trim().toLowerCase() : ''
    const password = typeof request.body?.password === 'string' ? request.body.password : ''
    if (email.length > 254 || password.length > 128) {
      return response.status(401).json({ error: 'Owner email or password is incorrect.' })
    }
    const owner = await Owner.findOne({ email }).select('+passwordHash name email role')
    if (!owner || owner.role !== 'owner' || !(await bcrypt.compare(password, owner.passwordHash))) {
      return response.status(401).json({ error: 'Owner email or password is incorrect.' })
    }

    owner.lastLoginAt = new Date()
    await owner.save()
    setOwnerSessionCookie(response, owner._id)
    return response.json({ owner: publicOwner(owner) })
  } catch (error) {
    return next(error)
  }
})

ownerAuthRouter.get('/me', requireOwner, (request, response) => {
  return response.json({ owner: request.owner })
})

ownerAuthRouter.post('/logout', (_request, response) => {
  const cookieOptions = ownerSessionCookieOptions()
  delete cookieOptions.maxAge
  response.clearCookie(ownerSessionCookieName, cookieOptions)
  return response.status(204).end()
})
