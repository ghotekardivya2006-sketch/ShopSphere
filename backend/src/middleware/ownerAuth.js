import { createHmac } from 'node:crypto'
import jwt from 'jsonwebtoken'
import { config } from '../config/environment.js'
import { Owner } from '../models/Owner.js'

export const ownerSessionCookieName = 'shopsphere_owner_session'
const ownerJwtSecret = createHmac('sha256', config.jwtSecret)
  .update('shopsphere-owner-session-v1')
  .digest('hex')

export function ownerSessionCookieOptions() {
  return {
    httpOnly: true,
    secure: config.nodeEnv === 'production',
    sameSite: 'strict',
    path: '/',
    maxAge: 8 * 60 * 60 * 1000,
  }
}

export function setOwnerSessionCookie(response, ownerId) {
  const token = jwt.sign({
    sub: String(ownerId),
    purpose: 'shopsphere-owner-session',
  }, ownerJwtSecret, { expiresIn: '8h' })
  response.cookie(ownerSessionCookieName, token, ownerSessionCookieOptions())
}

export async function requireOwner(request, response, next) {
  const token = request.cookies?.[ownerSessionCookieName]
  if (!token) return response.status(401).json({ error: 'Owner sign-in is required.' })

  try {
    const payload = jwt.verify(token, ownerJwtSecret)
    if (payload?.purpose !== 'shopsphere-owner-session' || typeof payload.sub !== 'string') {
      return response.status(401).json({ error: 'Owner session is invalid. Sign in again.' })
    }
    const owner = await Owner.findById(payload.sub).select('name email role')
    if (!owner || owner.role !== 'owner') {
      return response.status(401).json({ error: 'Owner account is no longer available.' })
    }
    request.ownerId = String(owner._id)
    request.owner = { id: request.ownerId, name: owner.name, email: owner.email }
    return next()
  } catch (error) {
    if (error.name === 'JsonWebTokenError' || error.name === 'TokenExpiredError') {
      return response.status(401).json({ error: 'Owner session has expired. Sign in again.' })
    }
    return next(error)
  }
}
