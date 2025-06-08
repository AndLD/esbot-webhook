import axios, { AxiosError } from 'axios'
import { getLogger } from '../utils/logger'
import { Utils } from '../utils/utils'
import fs from 'fs'

import { loadEsm } from 'load-esm'
import { STATIC_DIR } from '../utils/constants'
let fileType: typeof import('file-type')
;(async () => {
    fileType = await loadEsm<typeof import('file-type')>('file-type')
})()

const logger = getLogger('services/smartsender')

function init() {
    if (!fs.existsSync(STATIC_DIR + '/images')) {
        fs.mkdirSync(STATIC_DIR + '/images', { recursive: true })
        logger.info('Created images directory at:', STATIC_DIR + '/images')
    }
}

const _downloadAsBuffer = async (url: string, attempt = 1): Promise<Buffer | null> => {
    try {
        const response = await axios.get(url, { responseType: 'arraybuffer' })
        return Buffer.from(response.data, 'binary')
    } catch (error) {
        const isAggregateError = (error as AxiosError).toString().includes('AggregateError')
        const isGetAddrInfoError = (error as AxiosError).toString().includes('getaddrinfo')

        if ((error as AxiosError).status === 404) {
            logger.error(`404 for image URL: ${url}`)
            return null
        } else if (isAggregateError || isGetAddrInfoError) {
            const message = `${
                isAggregateError ? 'AggregateError' : 'getaddrinfo error'
            } for image URL: ${url}`

            if (attempt <= 5) {
                const waitTime = 2000
                logger.warn(
                    `${message}. Waiting ${(waitTime / 1000).toFixed(2)}s before retry, attempt ${
                        attempt + 1
                    }...`
                )
                await Utils.sleep(waitTime)

                return _downloadAsBuffer(url, attempt + 1)
            } else {
                logger.error(`${message}. It was last attempt.`)
                throw error
            }
        }
        throw error
    }
}

async function saveImage(eventId: string, imageUrl: string): Promise<string | null> {
    if (!imageUrl) {
        logger.warn(`No image URL provided for event ${eventId}`)
        return null
    }

    try {
        const buffer = await _downloadAsBuffer(imageUrl)
        if (!buffer) {
            logger.warn(`Failed to download image for event ${eventId} from URL: ${imageUrl}`)
            return null
        }

        const type = await fileType.fileTypeFromBuffer(buffer)
        const fileExtension = type?.ext || 'bin'

        const fileName = `${eventId}.${fileExtension}`
        const filePath = `${STATIC_DIR}/images/${fileName}`

        await Utils.writeFile(filePath, buffer)
        logger.debug(`Image saved as ${fileName}`)

        return fileName
    } catch (error) {
        logger.error(`Error saving image for event ${eventId}:`, error)
        return null
    }
}

async function getImageFilename(eventId: string): Promise<string | null> {
    try {
        const files = fs.readdirSync(STATIC_DIR + '/images')
        const found = files.find((file) => file.startsWith(`${eventId}.`))
        if (found) {
            logger.debug(`Image for event ${eventId} already exists: ${found}`)
            return found
        } else {
            logger.debug(`Image for event ${eventId} does not exist in static directory`)
            return null
        }
    } catch (error) {
        logger.error(`Error checking image existence for event ${eventId}:`, error)
        return null
    }
}

async function deleteImage(filename: string): Promise<void> {
    try {
        if (filename) {
            const filePath = `${STATIC_DIR}/images/${filename}`
            fs.unlinkSync(filePath)
            logger.debug(`Image deleted: ${filename}`)
        }
    } catch (error) {
        logger.error(`Error deleting image ${filename}:`, error)
    }
}

export const imageService = {
    init,
    saveImage,
    getImageFilename,
    deleteImage
}
