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
  app.use(express.json({ limit: '20kb', strict: true }))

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
  app.use((error, _request, response, _next) => {
    console.error('ShopSphere API request failed:', error.message)
    if (response.headersSent) return
    const status = Number.isInteger(error.status) && error.status >= 400 && error.status < 600 ? error.status : 500
    response.status(status).json({ error: status === 500 ? 'An unexpected server error occurred.' : error.message })
  })

  return app
}
