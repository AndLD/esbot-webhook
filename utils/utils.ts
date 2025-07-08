import { getLogger } from './logger'
import { deburr } from 'lodash'
import fs from 'fs'
import moment from 'moment-timezone'

const logger = getLogger('utils/utils')

export const Utils = {
    sleep(ms: number) {
        return new Promise((res) => setTimeout(res, ms))
    },
    getEnumKeyByValue(enumObj: any, value: string): string | undefined {
        return Object.keys(enumObj).find((key) => enumObj[key] === value)
    },
    escapeSpecialChars(str: string) {
        return deburr(str)
    },
    escapeTitle(str: string) {
        return Utils.escapeText(str).replace(/([()[]])/g, '\\$1')
    },
    escapeText(str: string) {
        return Utils.escapeSpecialChars(str.replace(/([_`~])/g, '\\$1').replace(/\*/g, ''))
    },
    escapeTags(tags: string[]) {
        if (!tags || !tags.length) {
            return []
        }

        return Array.from(
            new Set(
                tags
                    .map((item) => {
                        // Skip tag which starts with number
                        if (Utils.isDigit(item[0])) {
                            return ''
                        }

                        const unified = Utils.escapeSpecialChars(
                            item.replace(/([_`~\s.,!?\-])/g, '')
                        ).toLowerCase()

                        if (unified.length === 3) {
                            return unified.replace('&', '')
                        }

                        return unified.split('&')
                    })
                    .flat()
                    .filter((item) => item)
                    .map((item) => item.split('/'))
                    .flat()
                    .map((item) => (item.startsWith('#') ? item : `#${item}`))
            )
        )
    },
    refineTags(tags: string[]) {
        const escapedTags = Utils.escapeTags(tags)

        // Add category tag if any of its subcategories is present in the tags
        for (const [categoryTag, subcategories] of Object.entries(CATEGORIES)) {
            if (!escapedTags.includes(categoryTag)) {
                for (const triggers of Object.values(subcategories)) {
                    if (triggers.some((trigger) => escapedTags.includes(trigger))) {
                        escapedTags.unshift(categoryTag)
                        break
                    }
                }
            }
        }

        return escapedTags
    },
    isDigit(char: string) {
        return /^[0-9]$/.test(char)
    },
    chunkArray<T>(array: T[], chunkSize: number): T[][] {
        const chunks: T[][] = []
        for (let i = 0; i < array.length; i += chunkSize) {
            chunks.push(array.slice(i, i + chunkSize))
        }
        return chunks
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
                    ? moment.tz(startDateStr, 'MM/DD/YYYY', timezone)
                    : moment(startDateStr, 'MM/DD/YYYY')
                startDate = baseDate.clone().startOf('day').toISOString()
                endDate = baseDate.clone().endOf('day').toISOString()
        }

        return { startDate, endDate }
    }
}

const CATEGORIES = (() => {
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
            Latin: ['latin', 'reggaeton', 'salsa', 'bachata', 'cumbia', 'merengue', 'latin pop'],
            'World Music': [
                'world music',
                'global sounds',
                'international music',
                'cultural rhythms',
                'ethnic music',
                'traditional music',
                'folklore',
                'heritage music'
            ]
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
                'pickup'
            ],
            Soccer: ['football match', 'mls', 'lafc', 'fifa', 'world cup', 'soccer game'],
            Football: ['football', 'nfl', 'college football', 'super bowl', 'high school football'],
            Tennis: ['tennis', 'serve', 'match point', 'racket'],
            MMA: ['mma', 'ufc', 'mixed martial arts', 'fight night'],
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
            'Running Events': [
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
            ]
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
            Magic: [
                'magic',
                'illusionist',
                'magician',
                'escape act',
                'card tricks',
                'magic show',
                'hypnosis'
            ],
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
            ],
            'Stand-up': ['stand-up', 'comedy', 'open mic', 'comic', 'comedian', 'comedy night']
        },
        Art: {
            'Gallery Openings': [
                'gallery opening',
                'vernissage',
                'new exhibit',
                'art show',
                'artist reception',
                'gallery night'
            ],
            'Art Fairs': ['art fair', 'art expo', 'artist booths', 'art market', 'popup fair'],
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
            'Performance Art': ['performance art', 'live act'],
            Workshops: [
                'art workshop',
                'painting class',
                'sculpture workshop',
                'ceramics',
                'creative class',
                'printmaking'
            ]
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
            'Craft Workshops': ['craft workshop', 'arts & crafts', 'kids art', 'family art']
        }
    }

    // Escape category tags and trigger tags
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
})()

export const SUBCATEGORIES = Object.entries(CATEGORIES).flatMap(([category, subcategories]) => [
    category,
    ...Object.keys(subcategories)
])
