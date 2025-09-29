import { COLLECTION, MESSAGE_FORMAT, WEBHOOK_BASE_URL } from '../utils/constants'
import { getLogger } from '../utils/logger'
import { dbService } from './db'
import {
    EVENT_DUPLICATION_STATUS,
    EVENT_IMAGE_VALIDATION_STATUS,
    EVENT_STATUS,
    IMappedEventRecord
} from '../utils/interfaces/events'
import { ITelegramMessage } from '../utils/interfaces/telegram'
import { Utils } from '../utils/utils'
import { imageService } from './image'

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
            duplicationStatus: EVENT_DUPLICATION_STATUS.READY,
            imageValidationStatus: EVENT_IMAGE_VALIDATION_STATUS.READY,
            'event.tags': {
                $all: tags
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
    messageFormat: MESSAGE_FORMAT,
    contactId: string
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

            imageUrl = `${WEBHOOK_BASE_URL}/images/${imageFilename}`
        }

        let text = Utils.fillMessageTemplate(
            event.event.messageBuild![messageFormat],
            event._id.toHexString(),
            contactId
        )
        text = Utils.addExtraLinesToMessage(text)

        return {
            imageUrl,
            text
        }
    })

    return { messages, imageFilenamesToDelete }
}

export const eventService = {
    getEvents,
    convertEventsToMessages
}
