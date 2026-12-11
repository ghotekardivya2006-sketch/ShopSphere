import express from 'express'
import mongoose from 'mongoose'
import helmet from 'helmet'
import cors from 'cors'
import cookieParser from 'cookie-parser'
import { rateLimit } from 'express-rate-limit'
import { config } from './config/environment.js'
import { authRouter } from './routes/authRoutes.js'
import { activityRouter } from './routes/activityRoutes.js'
import { adminRouter } from './routes/adminRoutes.js'
import { paymentRouter } from './routes/paymentRoutes.js'
import { orderRouter } from './routes/orderRoutes.js'
import { privacyRouter } from './routes/privacyRoutes.js'
import { rewardRouter } from './routes/rewardRoutes.js'
import { reviewRouter } from './routes/reviewRoutes.js'
import { ownerAuthRouter } from './routes/ownerAuthRoutes.js'
import { productRouter } from './routes/productRoutes.js'

export function createApp() {
  const app = express()
  app.disable('x-powered-by')
  app.use(helmet())
  app.use(cors({
    credentials: true,
    origin(origin, callback) {
      if (!origin || config.frontendOrigins.includes(origin)) return callback(null, true)
      return callback(new Error('This origin is not allowed to access the ShopSphere API.'))
    },
  }))
  app.use(cookieParser())
  app.use(express.json({ limit: '64kb', strict: true }))

  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 30,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
  })
  const activityLimiter = rateLimit({
    windowMs: 60 * 1000,
    limit: 120,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
  })
  const adminLimiter = rateLimit({
    windowMs: 60 * 1000,
    limit: 120,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
  })

  app.get('/api/health', (_request, response) => {
    const connected = mongoose.connection.readyState === 1
    response.status(connected ? 200 : 503).json({
      status: connected ? 'ok' : 'unavailable',
      database: connected ? 'connected' : 'disconnected',
    })
  })
  app.use('/api/auth', authLimiter, authRouter)
  app.use('/api/owner/auth', authLimiter, ownerAuthRouter)
  app.use('/api/activity', activityLimiter, activityRouter)
  app.use('/api/privacy', authLimiter, privacyRouter)
  app.use('/api/admin', adminLimiter, adminRouter)
  app.use('/api/payments', paymentRouter)
  app.use('/api/orders', orderRouter)
  app.use('/api/rewards', rewardRouter)
  app.use('/api/reviews', reviewRouter)
  app.use('/api/products', productRouter)

  app.use((_request, response) => response.status(404).json({ error: 'API route not found.' }))
  app.use((error, request, response, _next) => {
    if (error.type === 'entity.too.large' || error.status === 413) {
      console.warn('ShopSphere request body exceeded the configured limit.', {
        method: request.method,
        path: request.path,
        contentLength: request.get('content-length') || 'unknown',
        limitBytes: error.limit,
      })
    }
    console.error('ShopSphere API request failed:', error.message)
    if (response.headersSent) return
    const status = Number.isInteger(error.status) && error.status >= 400 && error.status < 600 ? error.status : 500
    const message = status === 413
      ? 'Request body exceeds the allowed size.'
      : status === 500 ? 'An unexpected server error occurred.' : error.message
    response.status(status).json({ error: message })
  })

  return app
}
