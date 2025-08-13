import { Router, Express } from 'express'
import { eventController } from '../controllers/events'

export function setupRouters(app: Express) {
    const apiRouter = Router()
    app.use('/api', apiRouter)

    apiRouter.post('/webhook', eventController.postEventsToSmartSender)

    app.get('/event', eventController.handleRedirect)
}
