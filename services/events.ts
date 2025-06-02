import { COLLECTION } from '../utils/constants'
import { getLogger } from '../utils/logger'
import { dbService } from './db'
import { EVENT_STATUS, IMappedEventRecord } from '../utils/interfaces/events'

const logger = getLogger('services/events')

async function getEvents(
    filters: { startDate: string; tags: string[] },
    options?: { skip?: number }
) {
    try {
        const { startDate, tags } = filters

        const events = await dbService.getDocsByFilter<IMappedEventRecord>(
            COLLECTION.EVENTS,
            {
                status: EVENT_STATUS.READY,
                'event.tags': { $in: tags.map((tag) => new RegExp(tag, 'i')) },
                'event.startDate': { $gt: startDate },
                'event.messageBuild': { $exists: true }
            },
            { limit: 10, skip: options?.skip || 0 }
        )

        return events
    } catch (error: any) {
        logger.error(`Failed to get events: ${error.message}`)
        return []
    }
}

export const eventService = {
    getEvents
}
