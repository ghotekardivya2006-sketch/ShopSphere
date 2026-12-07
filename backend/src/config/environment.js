import dotenv from 'dotenv'

dotenv.config()

export const config = {
  port: Number(process.env.PORT) || 3001,
  nodeEnv: process.env.NODE_ENV || 'development',
  frontendOrigins: (process.env.FRONTEND_ORIGIN || 'http://localhost:5173,http://127.0.0.1:5173')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
  mongoUri: (process.env.MONGODB_URI || '').trim(),
  jwtSecret: process.env.JWT_SECRET || '',
}

export function requireServerConfiguration() {
  const missing = []
  if (!config.mongoUri) missing.push('MONGODB_URI')
  if (config.nodeEnv === 'production'
      && /^mongodb(?:\+srv)?:\/\/(?:[^@/]+@)?(?:localhost|127\.0\.0\.1)(?=[:/])/i.test(config.mongoUri)) {
    missing.push('MONGODB_URI (production must use a persistent remote MongoDB deployment)')
  }
  if (config.jwtSecret.length < 32) missing.push('JWT_SECRET (at least 32 characters)')
  if (missing.length) {
    throw new Error(`Missing backend configuration: ${missing.join(', ')}. Copy .env.example to .env and configure it locally.`)
  }
}
