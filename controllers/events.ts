import { Request, Response } from 'express'
import moment from 'moment'
import { Utils } from '../utils/utils'
import { eventService } from '../services/events'
import { smartSenderService } from '../services/smartsender'

async function postEventsToSmartSender(req: Request, res: Response) {
    if (!req.body.startDate) {
        res.status(400).json({ error: 'startDate is required' })
        return
    }
    if (!req.body.category) {
        res.status(400).json({ error: 'category is required' })
        return
    }

    const startDate = moment(req.body.startDate || '31/01/2020', 'DD/MM/YYYY').toISOString()
    const tags = Utils.refineTags(req.body.category.split('-')).map((tag) =>
        tag.startsWith('#') ? tag.slice(1) : tag
    )

    console.log('Debug 1', { startDate, tags })

    const events = await eventService.getEvents({ startDate, tags })
    const messages = events.map((event) => {
        return event.event.messageBuild!
    })
    await smartSenderService.postMessages(messages)

    res.json(events)
}

export const eventController = {
    postEventsToSmartSender
}
