import mongoose from 'mongoose'
import { createApp } from './app.js'
import { config, requireServerConfiguration } from './config/environment.js'

function getSafeErrorMessage(error) {
  let message = error instanceof Error ? error.message : String(error)
  message = message
    .replace(/mongodb(?:\+srv)?:\/\/[^\s"'`]+/gi, '[redacted MongoDB connection string]')
  if (config.mongoUri) message = message.replaceAll(config.mongoUri, '[redacted MongoDB connection string]')
  if (config.jwtSecret) message = message.replaceAll(config.jwtSecret, '[redacted]')
  return message
}

async function startServer() {
  console.log(`MONGODB_URI configured: ${config.mongoUri.trim().length > 0 ? 'yes' : 'no'}`)
  requireServerConfiguration()
  try {
    await mongoose.connect(config.mongoUri)
  } catch (error) {
    console.error(`MongoDB connection failed: ${getSafeErrorMessage(error)}`)
    throw new Error('ShopSphere API startup aborted because MongoDB could not be reached.')
  }
  console.log('MongoDB connected successfully')

  mongoose.connection.on('error', (error) => {
    console.error(`MongoDB connection failed: ${getSafeErrorMessage(error)}`)
  })
  mongoose.connection.on('disconnected', () => {
    console.error('MongoDB connection disconnected.')
  })

  const app = createApp()
  const server = app.listen(config.port, () => {
    console.log(`ShopSphere API listening on the configured port ${config.port}`)
  })

  const shutdown = async () => {
    server.close()
    await mongoose.disconnect()
  }
  process.once('SIGINT', shutdown)
  process.once('SIGTERM', shutdown)
}

startServer().catch((error) => {
  console.error(`ShopSphere API could not start: ${getSafeErrorMessage(error)}`)
  process.exit(1)
})
