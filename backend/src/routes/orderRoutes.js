import { Router } from 'express'
import { requireAuth } from '../middleware/auth.js'
import { ShopOrder } from '../models/ShopOrder.js'

export const orderRouter = Router()

orderRouter.use(requireAuth)

orderRouter.get('/', async (request, response, next) => {
  try {
    const page = Math.max(1, Math.min(100000, Number.parseInt(request.query.page, 10) || 1))
    const pageSize = Math.max(1, Math.min(50, Number.parseInt(request.query.pageSize, 10) || 25))
    const filter = { customerId: request.customerId }
    const [orders, total] = await Promise.all([
      ShopOrder.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * pageSize)
      .limit(pageSize)
      .lean(),
      ShopOrder.countDocuments(filter),
    ])
    return response.json({ orders, total, page, pageSize })
  } catch (error) {
    return next(error)
  }
})

orderRouter.get('/:orderId', async (request, response, next) => {
  try {
    const order = await ShopOrder.findOne({ _id: request.params.orderId, customerId: request.customerId }).lean()
    if (!order) return response.status(404).json({ error: 'Order not found.' })
    return response.json({ order })
  } catch (error) {
    return next(error)
  }
})
