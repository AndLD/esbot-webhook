import { getLogger } from './logger'
import { deburr } from 'lodash'
import fs from 'fs'
import moment from 'moment-timezone'
import { MESSAGE_FORMAT, WEBHOOK_BASE_URL } from './constants'

const logger = getLogger('utils/utils')

export const Utils = {
    // Format to local "Month DD, YYYY"
    formatDateRedeable(dateStr: string, options: Intl.DateTimeFormatOptions = {}): string {
        const date = new Date(dateStr)
        return date.toLocaleDateString('en-US', {
            timeZone: 'America/Los_Angeles',
            day: 'numeric',
            month: 'long',
            year: 'numeric',
            ...options
        })
    },
    // Format to local "YYYY-MM-DD"
    formatDateShort(dateStr: string): string {
        return moment.tz(dateStr, 'America/Los_Angeles').format('YYYY-MM-DD')
    },
    // Format to local "YYYY-MM-DD HH:mm"
    formatDateSplitted(dateStr: string): string {
        return moment.tz(dateStr, 'America/Los_Angeles').format('YYYY-MM-DD HH:mm')
    },
    // Format to UTC "YYYY-MM-DD"
    formatDateShortUTC(dateStr: string): string {
        return new Date(dateStr).toISOString().split('T')[0]
    },
    // Format to "HH:MM AM/PM"
    formatTime(dateStr: string) {
        const date = new Date(dateStr)
        return date.toLocaleTimeString('en-US', {
            timeZone: 'America/Los_Angeles',
            hour: '2-digit',
            minute: '2-digit'
        })
    },
    // Format dateStr and timeStr to ISO
    formatDateAndTimeToISOString(dateStr: string, timeStr: string, timezone: string) {
        return moment.tz(`${dateStr} ${timeStr}`, 'YYYY-MM-DD HH:mm', timezone).toISOString()
    },
    // Format local date YYYY-MM-DD to ISO
    formatDateShortToISOString(dateStr: string) {
        return moment.tz(dateStr, 'YYYY-MM-DD', 'America/Los_Angeles').toISOString()
    },
    // Format ISO to local "YYYY-MM-DDTHH:mm:ss"
    formatDateISOToLocal(dateStr: string, timezone: string) {
        return moment.tz(dateStr, timezone).format('YYYY-MM-DDTHH:mm:ss')
    },
    getDateRange(yearsBetween = 3) {
        const from = new Date().toISOString()
        const toDate = new Date(from)
        toDate.setFullYear(toDate.getFullYear() + yearsBetween)
        const to = toDate.toISOString()
        return { from, to }
    },
    sleep(ms: number) {
        return new Promise((res) => setTimeout(res, ms))
    },
    getEnumKeyByValue(enumObj: any, value: string): string | undefined {
        return Object.keys(enumObj).find((key) => enumObj[key] === value)
    },
    escapeSpecialChars(str: string) {
        return deburr(str)
    },
    escapeTitle(str: string, format: MESSAGE_FORMAT) {
        if (!str) {
            return 'MISSING TITLE'
        }

        return Utils.escapeDots(Utils.escapeText(str).replace(/([()[]])/g, '\\$1'), format)
    },
    escapeText(str: string) {
        return Utils.escapeSpecialChars(str.replace(/([_`~])/g, '\\$1').replace(/\*/g, ''))
    },
    escapeDots(str: string, format: MESSAGE_FORMAT) {
        // Escape all dots with a backslash (for Markdown/Telegram)
        if (format === MESSAGE_FORMAT.MARKDOWN || format === MESSAGE_FORMAT.TELEGRAM_MARKDOWN) {
            return str.replace(/\./g, '\u200B.')
        }

        return str
    },
    escapeTags(tags: string[]) {
        if (!tags || !tags.length) {
            return []
        }

        let escapedTags = Array.from(
            new Set(
                tags
                    .map((item) => {
                        const unified = Utils.escapeSpecialChars(
                            item.replace(/([_`~\s.,!?’'+\-])/g, '')
                        ).toLowerCase()

                        if (unified.length === 3) {
                            return unified.replace('&', '')
                        }

                        return unified.replace('&', 'n')
                    })
                    .flat()
                    .filter((item) => item)
                    .map((item) => item.split('/'))
                    .flat()
                    .map((item) => (item.startsWith('#') ? item : `#${item}`))
            )
        )

        // Replace particular tags
        escapedTags = Array.from(
            new Set(
                escapedTags.map((tag) => {
                    if (tag === '#sports') {
                        return '#sport'
                    }
                    if (tag === '#music' || tag === '#concert') {
                        return '#concerts'
                    }
                    if (tag === '#partys') {
                        return '#party'
                    }
                    if (tag === '#rnb') {
                        return '#rb'
                    }
                    if (tag === '#festival') {
                        return '#festivals'
                    }
                    if (tag === '#theatre') {
                        return '#theater'
                    }

                    return tag
                })
            )
        )

        return escapedTags
    },
    refineTags(tags: string[] | null, eventTextToParseTags?: string) {
        const escapedTags = Utils.escapeTags(tags || [])

        const processTags = (tagsToProcess: string[], currentTags: string[]) => {
            for (const [categoryTag, subcategories] of Object.entries(CATEGORIES)) {
                let categoryShouldBeAdded = tagsToProcess.includes(categoryTag)

                for (const [subcategoryTag, triggers] of Object.entries(subcategories)) {
                    const allPossibleTriggers = [subcategoryTag, ...triggers]
                    let subcategoryFound = false
                    for (const trigger of allPossibleTriggers) {
                        if (tagsToProcess.includes(trigger) && !OVERLAPPED_TAGS.has(trigger)) {
                            subcategoryFound = true
                            break
                        }
                    }

                    if (subcategoryFound) {
                        if (!currentTags.includes(subcategoryTag)) {
                            currentTags.unshift(subcategoryTag)
                        }
                        categoryShouldBeAdded = true
                    }
                }

                if (categoryShouldBeAdded && !currentTags.includes(categoryTag)) {
                    currentTags.unshift(categoryTag)
                }
            }
        }

        if (tags) {
            processTags(escapedTags, escapedTags)
        }

        if (eventTextToParseTags) {
            const eventTextTags = Utils.escapeTags(eventTextToParseTags.split(' '))
            processTags(eventTextTags, escapedTags)
        }

        return Array.from(new Set(escapedTags))
    },
    fillMessageTemplate(messageTemplate: string, eventId: string, contactId?: string): string {
        if (!WEBHOOK_BASE_URL) {
            throw new Error('WEBHOOK_BASE_URL is not set')
        }

        const webhookBaseUrlPlaceholder = '{{WEBHOOKBASEURL}}'
        const webhookBaseUrlPlaceholder_safe = encodeURIComponent(webhookBaseUrlPlaceholder)
        const eventIdPlaceholder = '{{EVENTID}}'
        const eventIdPlaceholder_safe = encodeURIComponent(eventIdPlaceholder)
        const contactIdPlaceholder = '{{CONTACTID}}'
        const contactIdPlaceholder_safe = encodeURIComponent(contactIdPlaceholder)

        const result = messageTemplate
            .replace(
                new RegExp(`${webhookBaseUrlPlaceholder}|${webhookBaseUrlPlaceholder_safe}`, 'g'),
                WEBHOOK_BASE_URL
            )
            .replace(new RegExp(`${eventIdPlaceholder}|${eventIdPlaceholder_safe}`, 'g'), eventId)

        if (contactId) {
            return result.replace(
                new RegExp(`${contactIdPlaceholder}|${contactIdPlaceholder_safe}`, 'g'),
                contactId
            )
        } else {
            return result.replace(
                new RegExp(
                    `&contactId=(${contactIdPlaceholder}|${contactIdPlaceholder_safe})`,
                    'g'
                ),
                ''
            )
        }
    },
    getAllTagFields(tags: string[] | null | undefined, eventTextToParseTags: string) {
        const initialTags = tags ? Utils.escapeTags(tags) : null
        const processedTags = Utils.refineTags(initialTags, eventTextToParseTags)

        const result = {
            initialTags,
            processedTags,
            tags: processedTags
        }

        logger.debug(`getAllTagFields result: ${JSON.stringify(result)}`)

        return result
    },
    async filterAsync<T>(arr: T[], callback: (item: T) => Promise<boolean>) {
        const results = await Promise.all(arr.map(callback))
        return arr.filter((_, index) => results[index])
    },
    async mapAsync<T, U>(
        arr: T[],
        callback: (item: T, index: number, array: T[]) => Promise<U>
    ): Promise<U[]> {
        return Promise.all(arr.map(callback))
    },
    async writeFile(filePath: string, data: string | Buffer) {
        return new Promise((resolve, reject) => {
            fs.writeFile(filePath, data, (err) => {
                if (err) {
                    logger.error(`Failed to write file ${filePath}: ${err.message}`)
                    reject(err)
                } else {
                    logger.info(`File written successfully: ${filePath}`)
                    resolve(true)
                }
            })
        })
    },
    calculateDateRange(
        startDateStr: string,
        timezone?: string
    ): { startDate: string; endDate: string } {
        let startDate: string
        let endDate: string
        const now = timezone ? moment.tz(timezone) : moment()

        switch (startDateStr) {
            case 'Today':
                startDate = now.clone().startOf('day').toISOString()
                endDate = now.clone().endOf('day').toISOString()
                break
            case 'Nearest Week':
                startDate = now.clone().startOf('day').toISOString()
                endDate = now.clone().add(7, 'days').endOf('day').toISOString()
                break
            case 'Nearest Weekends':
                const day = now.day()
                if (day === 6) {
                    // Saturday
                    startDate = now.clone().startOf('day').toISOString()
                    endDate = now.clone().add(1, 'day').endOf('day').toISOString()
                } else if (day === 0) {
                    // Sunday
                    startDate = now.clone().subtract(1, 'day').startOf('day').toISOString()
                    endDate = now.clone().endOf('day').toISOString()
                } else {
                    // Weekdays
                    const upcomingSaturday = now.clone().day(6)
                    startDate = upcomingSaturday.clone().startOf('day').toISOString()
                    endDate = upcomingSaturday.clone().add(1, 'day').endOf('day').toISOString()
                }
                break
            default:
                const baseDate = timezone
                    ? moment.tz(startDateStr, 'DD/MM/YYYY', timezone)
                    : moment(startDateStr, 'DD/MM/YYYY')
                startDate = baseDate.clone().startOf('day').toISOString()
                endDate = baseDate.clone().endOf('day').toISOString()
        }

        return { startDate, endDate }
    },
    // Escape category tags and trigger tags
    escapeCategoryAndTriggerTags(RAW_CATEGORIES: Record<string, Record<string, Array<string>>>) {
        const escapedCategories: Record<string, Record<string, string[]>> = {}
        for (const [category, subcategories] of Object.entries(RAW_CATEGORIES)) {
            const escapedCategory = Utils.escapeTags([category])[0]
            escapedCategories[escapedCategory] = {}
            for (const [subcategory, triggers] of Object.entries(subcategories)) {
                const escapedSubcategory = Utils.escapeTags([subcategory])[0]
                escapedCategories[escapedCategory][escapedSubcategory] = Utils.escapeTags(triggers)
            }
        }
        return escapedCategories
    },
    toBase64Url(str: string): string {
        return Buffer.from(str, 'utf-8')
            .toString('base64')
            .replace(/\+/g, '-')
            .replace(/\//g, '_')
            .replace(/=+$/, '')
    },
    fromBase64Url(base64url: string): string {
        let base64 = base64url.replace(/-/g, '+').replace(/_/g, '/')
        while (base64.length % 4) {
            base64 += '='
        }
        return Buffer.from(base64, 'base64').toString('utf-8')
    },
    addExtraLinesToMessage(text: string): string {
        return `${text}\n.\n.\n.\n.\n.`
    }
}

// Not for search categories, just for definitions
export const NOT_USED_CATEGORIES = (() => {
    const RAW_NOT_USED_CATEGORIES = {
        Business: {
            professional: [
                'professional',
                'business',
                'career',
                'finance',
                'technology',
                'realestate',
                'ai',
                'wts',
                'marketing',
                'networking',
                // 'meetup',
                'industryevent'
            ],
            education: ['highschool', 'schoolactivities']
        },
        Religion: {
            spirituality: [
                'religion',
                'spirituality',
                'mystic',
                'easternreligion',
                'christianity',
                'church',
                'religious'
            ]
        },
        Dating: {
            singles: [
                'singles',
                'lifestyle',
                'singlesevents',
                'speeddating',
                'speeddate',
                'speeddatingevents'
            ]
        },
        Film: {
            cinema: ['movie', 'filmmedia', 'screening', 'nightmares', 'tv']
        }
        // TODO: Remove?
        // Charity: {
        //     pets: ['pets', 'animalwelfare', 'animalrescue', 'animalshelter', 'animaladoption']
        // },
        // Party: {
        //     party: ['poolparty', 'poolparties', 'whiteparty', 'birthdayparty']
        // },
        // Food: {
        //     food: ['food', 'drink', 'pasta', 'wine', 'foodanddrink']
        // }
    }

    return Utils.escapeCategoryAndTriggerTags(RAW_NOT_USED_CATEGORIES)
})()
export const ALL_NOT_USED_TAGS = (() => {
    const allTags: string[] = []
    for (const category in NOT_USED_CATEGORIES) {
        allTags.push(category)
        for (const subcategory in NOT_USED_CATEGORIES[category]) {
            allTags.push(subcategory)
            allTags.push(...NOT_USED_CATEGORIES[category][subcategory])
        }
    }
    return [...new Set(allTags)]
})()
export const CATEGORIES_WITHOUT_NOT_USED_CATEGORIES = (() => {
    const RAW_CATEGORIES = {
        Concerts: {
            Rock: [
                'rock',
                'alternative rock',
                'hard rock',
                'classic rock',
                'punk rock',
                'alt rock',
                'metal',
                'rock show'
            ],
            Pop: ['pop', 'kpop', 'indiepop', 'poprock'],
            Classical: [
                'classical',
                'symphony',
                'orchestra',
                'chamber music',
                'string quartet',
                'philharmonic',
                'opera',
                'ballet'
            ],
            'Hip-hop': ['hip-hop', 'rap', 'trap', 'old school', 'new school', 'freestyle', 'drill'],
            'R&B': ['rb', 'soul', 'slow jam', 'funk'],
            Alternative: [
                'alternative',
                'indie',
                'indie rock',
                'indie pop',
                'alternative pop',
                'lo-fi',
                'bedroom pop',
                'dream pop'
            ],
            Jazz: ['jazz', 'live jazz', 'bebop', 'smooth jazz', 'blues'],
            Indie: ['indie', 'indie rock', 'indie pop', 'alternative pop'],
            Latin: [
                'latin',
                'reggaeton',
                'salsa',
                'bachata',
                'cumbia',
                'merengue',
                'latin pop',
                // Items added later:
                'latino',
                'afro-latino'
            ],
            'World Music': [
                'world music',
                'global sounds',
                'international music',
                'cultural rhythms',
                'ethnic music',
                'traditional music',
                'folklore',
                'heritage music',
                // Items added later:
                'indianmusic'
            ]
        },
        Party: {
            House: [
                'house',
                'deep house',
                'tech house',
                'funky house',
                'progressive house',
                'chicago house',
                'groove',
                'sunset session'
            ],
            Techno: [
                'techno',
                'minimal techno',
                'hard techno',
                'warehouse',
                'acid',
                'modular',
                'industrial',
                'berghain-style',
                'darkroom',
                'underground rave'
            ],
            Electronica: [
                'electronica',
                'synth',
                'idm',
                'downtempo',
                'ambient',
                'experimental',
                // Items added later:
                'electronicmusic',
                'edm',
                'electro'
            ],
            Afrobeat: [
                'afrobeat',
                'afrobeats',
                'afro house',
                'amapiano',
                'afrofusion',
                'afro rhythms'
            ],
            Latin: [
                'reggaeton',
                'salsa',
                'bachata',
                'latin night',
                'cumbia',
                'mambo',
                'latin vibes',
                'spanish music'
            ],
            'Hip-Hop': [
                'hip-hop',
                'rap',
                'trap',
                'old school',
                'new school',
                'freestyle',
                'drill',
                'R&B'
            ],
            '80s–00s': [
                '80s',
                '90s',
                '2000s',
                'throwback',
                'retro night',
                'nostalgia party',
                'y2k'
            ],
            Disco: ['disco', 'funk', 'boogie', 'nu-disco', 'groovy'],
            LGBTQ: [
                'queer',
                'lgbtq+',
                'drag',
                'vogue',
                'pride party',
                // Items added later:
                'lgbt'
            ],
            'Scenic Parties': [
                'rooftop',
                'pool party',
                'villa',
                'mansion',
                'private party',
                'invite only',
                'sunset view',
                'backyard'
            ]
        },
        Festivals: {
            Dance: ['dance festival', 'edm festival', 'music fest', 'open air'],
            Food: [
                'food festival',
                'street food festival',
                'bbq fest',
                'brunch fest',
                'taco fest',
                'noodle fest'
            ],
            'film festival': ['movie festival', 'animation festival', 'short films festival'],
            'art festival': ['art fair', 'live painting', 'mural festival'], // Subcategory name: "Art" -> "art festival"
            'Beer & Wine': ['beer fest', 'wine fest', 'craft beer fest'],
            Cars: ['car show', 'car festival', 'auto expo', 'drift event']
        },
        Sport: {
            Basketball: [
                'basketball',
                'nba',
                'clippers',
                'lakers',
                'hoops',
                '3x3',
                'dunk',
                'basket',
                'court',
                'slam dunk',
                'pickup',
                // Items added later:
                'wnba'
            ],
            Soccer: ['football match', 'mls', 'lafc', 'fifa', 'world cup', 'soccer game'],
            Football: ['football', 'nfl', 'college football', 'super bowl', 'high school football'],
            Tennis: ['tennis', 'serve', 'match point', 'racket'],
            'Combat Sports': ['mma', 'ufc', 'mixed martial arts', 'fight night'],
            Running: [
                'marathon',
                '5k',
                '10k',
                'half marathon',
                'trail run',
                'city run',
                'fun run',
                'charity run',
                'run club',
                'night run'
            ],
            'Car Racing': [
                'car racing',
                'drift',
                'drag race',
                'track day',
                'auto show',
                'racing event',
                'rally',
                'motorsport',
                'street race'
            ],
            // Items added later:
            Horses: ['horses', 'horse', 'horsebackriding'],
            Baseball: ['baseball']
        },
        Theater: {
            Spectacle: ['spectacle', 'immersive show', 'large-scale', 'theatrical experience'],
            Plays: [
                'play',
                'stage play',
                'drama',
                'theatrical performance',
                'broadway play',
                'one-act'
            ],
            Musicals: [
                'musical',
                'musical theater',
                'broadway',
                'show tunes',
                'singing',
                'choreography',
                'musical number'
            ],
            'Stand-up': ['stand-up', 'comedy', 'open mic', 'comic', 'comedian', 'comedy night'],
            // TODO: Include into More subcategory
            // Magic: [
            //     'magic',
            //     'illusionist',
            //     'magician',
            //     'escape act',
            //     'card tricks',
            //     'magic show',
            //     'hypnosis'
            // ],
            Circus: ['circus', 'acrobats', 'clown', 'ringmaster', 'juggling', 'trapeze', 'cirque'],
            Ballet: ['ballet', 'choreography', 'classical dance', 'ensemble'],
            Opera: [
                'opera',
                'aria',
                'libretto',
                'soprano',
                'tenor',
                'mezzo',
                'overture',
                'philharmonic',
                'classical vocals'
            ]
        },
        Art: {
            Museums: [
                'museum',
                'exhibition',
                'permanent collection',
                'lacma',
                'the broad',
                'getty',
                'moca',
                'museum night',
                'free museum day'
            ],
            'Gallery Openings': [
                'gallery opening',
                'vernissage',
                'new exhibit',
                'art show',
                'artist reception',
                'gallery night'
            ],
            'Art Fairs': ['art fair', 'art expo', 'artist booths', 'art market', 'popup fair'],
            Installations: ['installation', 'immersive', 'light art'],
            'Street Art': ['street art', 'mural', 'graffiti', 'live painting'],
            Talks: [
                'artist talk',
                'curator talk',
                'panel',
                'art discussion',
                'moderated talk',
                'keynote speaker'
            ],
            // TODO: Include into More subcategory
            // 'Performance Art': ['performance art', 'live act'],
            Workshops: [
                'art workshop',
                'painting class',
                'sculpture workshop',
                'ceramics',
                'creative class',
                'printmaking'
            ],
            // Items added later:
            books: ['author', 'authors', 'authortalks', 'booksigning', 'bookevents', 'romance']
        },
        Family: {
            'Holiday Specials': [
                'holiday event',
                'christmas',
                'halloween',
                'easter',
                'valentine',
                'santa',
                'pumpkin patch'
            ],
            'Family Festivals': ['family festival', 'cultural fest', 'family market'],
            'Amusement Parks': [
                'amusement park',
                'carnival rides',
                'disneyland',
                'universal studios',
                'family ride'
            ],
            'Zoo & Aquarium': [
                'zoo',
                'aquarium',
                'petting zoo',
                'animal encounter',
                'exotic animals',
                'nature park'
            ],
            'Kids’ Concerts': [
                'kids concert',
                'family music',
                "children's music",
                'live kids show',
                'kids band'
            ],
            'Science Events': ['science event', 'science center', 'kids lab', 'discovery center'],
            'Outdoor Games': ['outdoor games', 'relay', 'family picnic'],
            'Craft Workshops': ['craft workshop', 'arts & crafts', 'kids art', 'family art'],
            Circus: []
        }
    }

    return Utils.escapeCategoryAndTriggerTags(RAW_CATEGORIES)
})()
export const CATEGORIES = (() => {
    return {
        ...CATEGORIES_WITHOUT_NOT_USED_CATEGORIES,
        ...NOT_USED_CATEGORIES
    }
})()
export const ALL_AVAILABLE_TAGS = (() => {
    const allTags: string[] = []
    for (const category in CATEGORIES) {
        allTags.push(category)
        for (const subcategory in CATEGORIES[category]) {
            allTags.push(subcategory)
            allTags.push(...CATEGORIES[category][subcategory])
        }
    }
    return [...new Set(allTags)]
})()
export const OVERLAPPED_TAGS = (() => {
    const tagToCategories = new Map<string, Set<string>>()

    for (const categoryTag in CATEGORIES) {
        for (const subcategoryTag in CATEGORIES[categoryTag]) {
            const triggers = [subcategoryTag, ...CATEGORIES[categoryTag][subcategoryTag]]
            for (const trigger of triggers) {
                if (!tagToCategories.has(trigger)) {
                    tagToCategories.set(trigger, new Set<string>())
                }
                tagToCategories.get(trigger)!.add(categoryTag)
            }
        }
    }

    const overlapped = new Set<string>()
    for (const [tag, categories] of tagToCategories.entries()) {
        if (categories.size > 1) {
            overlapped.add(tag)
        }
    }
    return overlapped
})()
export const CATEGORIES_SUBCATEGORIES = (() => {
    const result: Record<string, string[]> = {}

    for (const category in CATEGORIES) {
        result[category] = Object.keys(CATEGORIES[category])
    }

    return result
})()
export const SUBCATEGORIES_CATEGORIES = (() => {
    const result: Record<string, string> = {}

    for (const category in CATEGORIES) {
        for (const subcategory in CATEGORIES[category]) {
            result[subcategory] = category
        }
    }

    return result
})()
