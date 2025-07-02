import { startApp, stopApp } from './setup'
import { getLogger } from './utils/logger'

const logger = getLogger('index')

startApp()

process.on('uncaughtException', function (err) {
    logger.error(`UNCAUGHT EXCEPTION: ${err}`)
})

async function cleanup() {
    await stopApp()
    process.exit(0)
}
process.on('SIGINT', cleanup)
process.on('SIGTERM', cleanup)
process.on('SIGUSR2', cleanup)
