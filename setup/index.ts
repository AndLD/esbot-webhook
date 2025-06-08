import httpServer from 'http'
import dotenv from 'dotenv'
dotenv.config({ path: `.env.${process.env.NODE_ENV || 'development'}` })
import { getLogger } from '../utils/logger'
import { dbService, mongoClient } from '../services/db'
import { setupServer } from './server'
import packageJson from '../package.json'
import { environment } from '../utils/constants'
import { imageService } from '../services/image'

const logger = getLogger('setup/index')

const port = process.env.PORT || 8080
let server: httpServer.Server | null = null

export async function startApp() {
    logger.info(`${packageJson.name} ${packageJson.version}. Starting app...`)

    imageService.init()
    server = setupServer()
    await dbService.init()

    server.listen(port, () => {
        logger.info(`Server has been started on ${port}, env=${environment}`)
    })
}

export async function stopApp() {
    if (server) {
        server.close()
    }

    await mongoClient.close()
}
