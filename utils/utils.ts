import { getLogger } from './logger'
import { deburr } from 'lodash'
import fs from 'fs'
import moment from 'moment-timezone'
import { MESSAGE_FORMAT, WEBHOOK_BASE_URL } from './constants'
import axios, { AxiosError } from 'axios'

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
    escapeAllNonAllowedChars(str: string) {
        return str.replace(/[^a-zA-Z0-9]/g, '') // Relies OCR service escapes \n on its own
    },
    escapeTags(tags: string[]) {
        if (!tags || !tags.length) {
            return []
        }

        let escapedTags = Array.from(
            new Set(
                tags
                    .map((item) => {
                        let unified = Utils.escapeSpecialChars(
                            Utils.escapeAllNonAllowedChars(item)
                            // TODO: Remove. Or revert on any tags normalization issue.
                            // item.replace(/([_`~\s.,!?’'+\-–—])/g, '')
                        ).toLowerCase()

                        if (unified.length === 3) {
                            unified = unified.replace('&', '')
                        } else {
                            unified = unified.replace('&', 'n')
                        }

                        return unified
                    })
                    .flat()
                    .filter((item) => item)
                    .map((item) => item.split('/'))
                    .flat()
                    .map((item) => (item.startsWith('#') ? item : `#${item}`))
                    .filter((item) => item.length > 2)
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
                    if (tag === '#families') {
                        return '#family'
                    }

                    return tag
                })
            )
        )

        return escapedTags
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
    },
    async downloadAsBuffer(
        url: string,
        maxAttempt = 5,
        waitTime = 2000,
        attempt = 1,
        timeout = 120_000
    ): Promise<Buffer | null> {
        try {
            const response = await axios.get(url, {
                responseType: 'arraybuffer',
                timeout
            })
            return Buffer.from(response.data, 'binary')
        } catch (error) {
            const isAggregateError = (error as AxiosError).toString().includes('AggregateError')
            const isGetAddrInfoError = (error as AxiosError).toString().includes('getaddrinfo')
            const isSocketHangUp = (error as AxiosError).toString().includes('socket hang up')
            const isTimeoutError = (error as AxiosError).toString().includes('timeout')

            if ((error as AxiosError).status === 404) {
                logger.error(`404 for image URL: ${url}`)
                return null
            } else if (isAggregateError || isGetAddrInfoError || isSocketHangUp || isTimeoutError) {
                const message = `${
                    isAggregateError
                        ? 'AggregateError'
                        : isGetAddrInfoError
                        ? 'getaddrinfo error'
                        : isTimeoutError
                        ? 'Timeout error'
                        : 'Socket hang up'
                } for image URL: ${url}`

                if (attempt <= maxAttempt) {
                    logger.warn(
                        `${message}. Waiting ${(waitTime / 1000).toFixed(
                            2
                        )}s before retry, attempt ${attempt + 1}...`
                    )
                    await Utils.sleep(waitTime)

                    return Utils.downloadAsBuffer(url, maxAttempt, waitTime, attempt + 1)
                } else {
                    logger.error(`${message}. It was last attempt.`)
                    throw error
                }
            }
            throw error
        }
    }
}
