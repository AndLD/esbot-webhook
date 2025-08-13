import { Request, Response } from 'express'
import { Utils } from '../utils/utils'
import { eventService } from '../services/events'
import { smartSenderService } from '../services/smartsender'
import { CITIES, COUNTRIES, MESSAGE_FORMAT, WEBHOOK_BASE_URL } from '../utils/constants'
import { getLogger } from '../utils/logger'
import { imageService } from '../services/image'
import crypto from 'crypto'

const logger = getLogger('controllers/events')

async function postEventsToSmartSender(req: Request, res: Response) {
    if (!WEBHOOK_BASE_URL) {
        res.status(500).json({ error: 'HOST (WEBHOOK_BASE_URL) environment variable is not set' })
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
    const rawTags = req.body.category.split(' - ')
    if (rawTags.length < 2) {
        res.status(400).json({ error: 'category is not valid' })
        return
    }
    if (!req.body.contactId) {
        res.status(400).json({ error: 'contactId is required' })
        return
    }

    let city = req.body.city
    let country = req.body.country
    let timezone = req.body.timezone
    const contactId = req.body.contactId
    const page = !req.body.page || parseInt(req.body.page) < 1 ? 1 : parseInt(req.body.page)

    // Los Angeles
    if (!city || !country) {
        city = CITIES.LOS_ANGELES
        country = COUNTRIES.USA
        timezone = 'America/Los_Angeles'
    }

    const { startDate, endDate } = Utils.calculateDateRange(req.body.startDate, timezone)

    const tags = Utils.escapeTags(rawTags)

    logger.info('postEventsToSmartSender. Body:', req.body)

    const { events, totalPages } = await eventService.getEvents(
        { startDate, endDate, tags, city, country },
        { page }
    )

    if (events.length) {
        setTimeout(async () => {
            const sourcePlatform = await smartSenderService.getSourcePlatform(contactId)

            const messageFormat = ['telegram', 'skype'].includes(sourcePlatform)
                ? MESSAGE_FORMAT.HTML
                : MESSAGE_FORMAT.MARKDOWN

            const { messages, imageFilenamesToDelete } = await eventService.convertEventsToMessages(
                events,
                messageFormat,
                contactId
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

function handleRedirect(req: Request, res: Response) {
    const { originalUrl: originalUrlBase64, urlType, eventId, contactId } = req.query

    if (!originalUrlBase64) {
        res.status(400).json({ error: 'originalUrl is required' })
        return
    }

    const decodedUrl = Utils.fromBase64Url(originalUrlBase64 as string)

    // Optional safety check
    if (!/^https?:\/\//i.test(decodedUrl)) {
        res.status(400).json({ error: 'Invalid redirect URL' })
        return
    }

    const nonce = crypto.randomBytes(16).toString('base64')
    res.setHeader('Content-Security-Policy', `script-src 'self' 'nonce-${nonce}';`)

    const html = `
        <!DOCTYPE html>
        <html>
        <head>
            <title>Redirecting...</title>
            <script nonce="${nonce}">
                window.location.href = "${decodedUrl}";
            </script>
        </head>
        <body>
            <p>Redirecting to ${decodedUrl}...</p>
        </body>
        </html>
    `

    res.send(html)
}

export const eventController = {
    postEventsToSmartSender,
    handleRedirect
}
