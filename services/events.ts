import { COLLECTION, MESSAGE_FORMAT } from '../utils/constants'
import { getLogger } from '../utils/logger'
import { dbService } from './db'
import { EVENT_STATUS, IMappedEventRecord } from '../utils/interfaces/events'
import { ITelegramMessage } from '../utils/interfaces/telegram'
import { Utils } from '../utils/utils'
import { imageService } from './image'
import { ngrokService } from './ngrok'

const logger = getLogger('services/events')

const PAGE_SIZE = 10

async function getEvents(
    filters: { startDate: string; endDate: string; tags: string[]; city: string; country: string },
    options: { page: number }
) {
    try {
        const { startDate, endDate, tags, city, country } = filters
        const skip = (options.page - 1) * PAGE_SIZE

        const filter = {
            status: EVENT_STATUS.READY,
            'event.tags': {
                $in: [tags[1].toLowerCase() === 'more' ? tags[0] : tags[1]].map(
                    (tag) => new RegExp(tag, 'i')
                )
            },
            'event.startDate': {
                $gte: startDate,
                $lte: endDate
            },
            'event.messageBuild': { $exists: true },
            'event.venue.city': city,
            'event.venue.country': country
        }

        logger.debug('Query filter:', filter)

        const total = await dbService.getDocsCountByFilter(COLLECTION.EVENTS, filter)
        const totalPages = Math.ceil(total / PAGE_SIZE)
        const events = await dbService.getDocsByFilter<IMappedEventRecord>(
            COLLECTION.EVENTS,
            filter,
            {
                limit: PAGE_SIZE,
                skip,
                sort: { rating: -1, 'event.startDate': 1 }
            }
        )

        return { events, totalPages }
    } catch (error: any) {
        logger.error(`Failed to get events: ${error.message}`)
        return { events: [], totalPages: 0 }
    }
}

async function convertEventsToMessages(
    events: IMappedEventRecord[],
    messageFormat: MESSAGE_FORMAT
) {
    const imageFilenamesToDelete: string[] = []

    const messages: ITelegramMessage[] = await Utils.mapAsync(events, async (event) => {
        let imageUrl = null
        if (event.event.imageUrl) {
            const eventId = event._id.toString()

            let imageFilename = await imageService.getImageFilename(eventId)
            if (!imageFilename) {
                imageFilename = await imageService.saveImage(eventId, event.event.imageUrl)
            }

            if (imageFilename) {
                imageFilenamesToDelete.push(imageFilename)
            }

            imageUrl = `${ngrokService.getHost()}/images/${imageFilename}`
        }

        return {
            imageUrl,
            text: event.event.messageBuild![messageFormat]
        }
    })

    return { messages, imageFilenamesToDelete }
}

export const eventService = {
    getEvents,
    convertEventsToMessages
}
