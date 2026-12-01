import mongoose from 'mongoose'
import { createApp } from './app.js'
import { config, requireServerConfiguration } from './config/environment.js'

async function startServer() {
  requireServerConfiguration()
  await mongoose.connect(config.mongoUri)
  const app = createApp()
  const server = app.listen(config.port, () => {
    process.stderr.write(`ShopSphere API listening on port ${config.port}\n`)
  })

  const shutdown = async () => {
    server.close()
    await mongoose.disconnect()
  }
  process.once('SIGINT', shutdown)
  process.once('SIGTERM', shutdown)
}

startServer().catch((error) => {
  process.stderr.write(`ShopSphere API could not start: ${error.message}\n`)
  process.exitCode = 1
})
