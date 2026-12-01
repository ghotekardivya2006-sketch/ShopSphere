import { Router } from 'express'
import jwt from 'jsonwebtoken'
import { config } from '../config/environment.js'
import { requireAuth } from '../middleware/auth.js'
import { Customer } from '../models/Customer.js'

export const privacyRouter = Router()
export const anonymousConsentCookieName = 'shopsphere_analytics_consent'
const anonymousConsentCookieOptions = {
  httpOnly: true,
  secure: config.nodeEnv === 'production',
  sameSite: 'strict',
  path: '/api/activity',
  maxAge: 180 * 24 * 60 * 60 * 1000,
}

privacyRouter.put('/anonymous-consent', async (request, response) => {
  if (typeof request.body?.analyticsConsent !== 'boolean') {
    return response.status(400).json({ error: 'Analytics consent must be true or false.' })
  }
  if (!request.body.analyticsConsent) {
    response.clearCookie(anonymousConsentCookieName, { ...anonymousConsentCookieOptions, maxAge: undefined })
    return response.json({ analyticsConsent: false })
  }
  const sessionId = request.body.sessionId
  if (typeof sessionId !== 'string' || !/^[\da-f]{8}-[\da-f]{4}-[1-8][\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i.test(sessionId)) {
    return response.status(400).json({ error: 'A valid anonymous session ID is required.' })
  }
  response.cookie(anonymousConsentCookieName, jwt.sign({
    purpose: 'anonymous-analytics-consent',
    sessionId,
  }, config.jwtSecret, { expiresIn: '180d' }), anonymousConsentCookieOptions)
  return response.json({ analyticsConsent: true })
})

privacyRouter.get('/consent', requireAuth, async (request, response, next) => {
  try {
    const customer = await Customer.findById(request.customerId).select('analyticsConsent analyticsConsentUpdatedAt')
    if (!customer) return response.status(404).json({ error: 'Customer account not found.' })
    return response.json({
      analyticsConsent: customer.analyticsConsent === true,
      updatedAt: customer.analyticsConsentUpdatedAt,
    })
  } catch (error) {
    return next(error)
  }
})

privacyRouter.put('/consent', requireAuth, async (request, response, next) => {
  try {
    if (typeof request.body?.analyticsConsent !== 'boolean') {
      return response.status(400).json({ error: 'Analytics consent must be true or false.' })
    }
    const customer = await Customer.findByIdAndUpdate(request.customerId, {
      $set: {
        analyticsConsent: request.body.analyticsConsent,
        analyticsConsentUpdatedAt: new Date(),
      },
    }, { new: true }).select('analyticsConsent analyticsConsentUpdatedAt')
    if (!customer) return response.status(404).json({ error: 'Customer account not found.' })
    return response.json({
      analyticsConsent: customer.analyticsConsent,
      updatedAt: customer.analyticsConsentUpdatedAt,
    })
  } catch (error) {
    return next(error)
  }
})
