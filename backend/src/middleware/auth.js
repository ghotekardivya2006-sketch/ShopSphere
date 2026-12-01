import jwt from 'jsonwebtoken'
import { config } from '../config/environment.js'

export const sessionCookieName = 'shopsphere_session'

export function createSessionCookieOptions() {
  return {
    httpOnly: true,
    secure: config.nodeEnv === 'production',
    sameSite: 'strict',
    path: '/',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  }
}

export function setSessionCookie(response, customerId) {
  const token = jwt.sign({ sub: String(customerId) }, config.jwtSecret, { expiresIn: '7d' })
  response.cookie(sessionCookieName, token, createSessionCookieOptions())
}

export function requireAuth(request, response, next) {
  const token = request.cookies?.[sessionCookieName]
  if (!token) return response.status(401).json({ error: 'Sign in is required.' })

  try {
    const payload = jwt.verify(token, config.jwtSecret)
    if (!payload || typeof payload.sub !== 'string') return response.status(401).json({ error: 'Your session is invalid. Sign in again.' })
    request.customerId = payload.sub
    return next()
  } catch {
    return response.status(401).json({ error: 'Your session has expired. Sign in again.' })
  }
}

export function optionalAuth(request, response, next) {
  const token = request.cookies?.[sessionCookieName]
  if (!token) return next()

  try {
    const payload = jwt.verify(token, config.jwtSecret)
    if (!payload || typeof payload.sub !== 'string') {
      return response.status(401).json({ error: 'Your session is invalid. Sign in again.' })
    }
    request.customerId = payload.sub
    return next()
  } catch {
    return response.status(401).json({ error: 'Your session has expired. Sign in again.' })
  }
}

