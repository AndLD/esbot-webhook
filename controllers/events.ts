import { Request, Response } from 'express'
import moment from 'moment-timezone'
import { Utils } from '../utils/utils'
import { eventService } from '../services/events'
import { smartSenderService } from '../services/smartsender'
import { CITIES, COUNTRIES, HOST, MESSAGE_FORMAT } from '../utils/constants'
import { getLogger } from '../utils/logger'
import { imageService } from '../services/image'

const logger = getLogger('controllers/events')

async function postEventsToSmartSender(req: Request, res: Response) {
    if (!HOST) {
        res.status(500).json({ error: 'HOST environment variable is not set' })
        return
    }
    if (!req.body.startDate) {
        res.status(400).json({ error: 'startDate is required' })
        return
    }
    if (!req.body.category) {
        res.status(400).json({ error: 'category is required' })
        return
    }
    if (!req.body.contactId) {
        res.status(400).json({ error: 'contactId is required' })
        return
    }

    let city = req.body.city
    let country = req.body.country
    let timezone = req.body.timezone
    const page = !req.body.page || parseInt(req.body.page) < 1 ? 1 : parseInt(req.body.page)

    // Los Angeles
    if (!city || !country) {
        city = CITIES.LOS_ANGELES
        country = COUNTRIES.USA
        timezone = 'America/Los_Angeles'
    }

    const baseDate = timezone
        ? moment.tz(req.body.startDate || '31/01/2020', 'DD/MM/YYYY', timezone)
        : moment(req.body.startDate || '31/01/2020', 'DD/MM/YYYY')
    const startDate = baseDate.toISOString()
    const endDate = baseDate.clone().add(1, 'day').toISOString()

    const tags = Utils.refineTags(req.body.category.split('-')).map((tag) =>
        tag.startsWith('#') ? tag.slice(1) : tag
    )

    logger.info('postEventsToSmartSender. Body:', req.body)

    const { events, totalPages } = await eventService.getEvents(
        { startDate, endDate, tags, city, country },
        { page }
    )

    if (events.length) {
        setTimeout(async () => {
            const sourcePlatform = await smartSenderService.getSourcePlatform(req.body.contactId)

            const messageFormat = ['telegram', 'skype'].includes(sourcePlatform)
                ? MESSAGE_FORMAT.HTML
                : MESSAGE_FORMAT.MARKDOWN

            const { messages, imageFilenamesToDelete } = await eventService.convertEventsToMessages(
                events,
                messageFormat
            )

            logger.info(
                `postEventsToSmartSender. Messages count: ${messages.length}. Source platform: ${sourcePlatform}. Message format: ${messageFormat}`
            )

            smartSenderService.postMessages(req.body.contactId, messages).then(() => {
                imageFilenamesToDelete.forEach((filename) => {
                    imageService.deleteImage(filename)
                })
            })
            logger.info('postEventsToSmartSender. Messages sent')
        }, 1000)
    }

    res.json({ events, page, totalPages })
}

export const eventController = {
    postEventsToSmartSender
}
