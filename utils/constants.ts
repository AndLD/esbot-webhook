import { getLogger } from './logger'

const logger = getLogger('utils/constants')

export const startTimestamp = Date.now()

export const environment = process.env.NODE_ENV || 'development'
export const isProduction = environment === 'production'
export const isStaging = environment === 'staging'
export const isSslEnabled = process.env.SSL_ENABLED === 'true'

export enum COLLECTION {
    EVENTS = 'events'
}

export enum WEBSITES {
    RA = 'https://ra.co',
    DICE = 'https://dice.fm',
    TICKETMASTER = 'https://www.ticketmaster.com',
    AXS = 'https://www.axs.com',
    EVENTBRITE = 'https://www.eventbrite.com',
    ALLEVENTS = 'https://allevents.in',
    TODAYTIX = 'https://www.todaytix.com',
    STUBHUB = 'https://www.stubhub.com',
    LIVENATION = 'https://www.livenation.com',
    SEATGEEK = 'https://seatgeek.com',
    VIVIDSEATS = 'https://www.vividseats.com'
}

export enum COUNTRIES {
    USA = 'United States'
}
export const COUNTRIES_BY_CODES: Record<string, COUNTRIES> = {
    US: COUNTRIES.USA
}
export enum CITIES {
    LOS_ANGELES = 'Los Angeles'
}

export enum MESSAGE_FORMAT {
    HTML = 'html',
    MARKDOWN = 'markdown',
    TELEGRAM_MARKDOWN = 'telegram_markdown'
}

export const STATIC_DIR = __dirname + (isProduction || isStaging ? '/../../static' : '/../static')

export const WEBHOOK_BASE_URL = process.env.HOST
