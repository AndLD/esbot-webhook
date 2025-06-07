import { COLLECTION } from '../utils/constants'
import { getLogger } from '../utils/logger'
import { dbService } from './db'
import { EVENT_STATUS, IMappedEventRecord } from '../utils/interfaces/events'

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
            'event.tags': { $in: tags.map((tag) => new RegExp(tag, 'i')) },
            'event.startDate': {
                $gt: startDate,
                $lt: endDate
            },
            'event.messageBuild': { $exists: true },
            'event.venue.city': city,
            'event.venue.country': country
        }

        const total = await dbService.getDocsCountByFilter(COLLECTION.EVENTS, filter)
        const totalPages = Math.ceil(total / PAGE_SIZE)
        const events = await dbService.getDocsByFilter<IMappedEventRecord>(
            COLLECTION.EVENTS,
            filter,
            {
                limit: PAGE_SIZE,
                skip,
                sort: { 'event.startDate': 1 }
            }
        )

        return { events, totalPages }
    } catch (error: any) {
        logger.error(`Failed to get events: ${error.message}`)
        return { events: [], totalPages: 0 }
    }
}

export const eventService = {
    getEvents
}
