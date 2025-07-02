import httpServer from 'http'
import httpsServer from 'https'
import dotenv from 'dotenv'
dotenv.config({ path: `.env.${process.env.NODE_ENV || 'development'}` })
import { getLogger } from '../utils/logger'
import { dbService, mongoClient } from '../services/db'
import { setupSecureServer, setupServer } from './server'
import packageJson from '../package.json'
import { environment } from '../utils/constants'
import { imageService } from '../services/image'

const logger = getLogger('setup/index')

const httpPort = parseInt(process.env.HTTP_PORT || '80')
const httpsPort = parseInt(process.env.HTTPS_PORT || '443')

let server: httpServer.Server | null = null
let secureServer: httpsServer.Server | null = null

export async function startApp() {
    logger.info(`${packageJson.name} ${packageJson.version}, env=${environment}. Starting app...`)

    imageService.init()
    server = setupServer()
    secureServer = setupSecureServer()
    await dbService.init()

    secureServer.listen(httpsPort, () => {
        logger.info(`HTTPS server has been started on ${httpsPort}`)
    })
    server.listen(httpPort, () => {
        logger.info(`HTTP server has been started on ${httpPort}`)
    })
}

export async function stopApp() {
    if (server) {
        server.close()
    }

    await mongoClient.close()
}
