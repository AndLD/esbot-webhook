import ngrok from 'ngrok'
import { getLogger } from '../utils/logger'

const logger = getLogger('services/ngrok')

let HOST: string

async function init() {
    if (process.env.HOST) {
        HOST = process.env.HOST
    } else {
        try {
            HOST = await ngrok.connect({
                proto: 'http',
                authtoken: process.env.NGROK_AUTH_TOKEN,
                region: 'us',
                subdomain: process.env.NGROK_SUBDOMAIN,
                addr: process.env.HTTP_PORT || 80
            })
            logger.info(`Ngrok connected. Host: ${HOST}`)
        } catch (error) {
            await ngrok.disconnect()
            logger.error(`Failed to connect to ngrok: ${error}`)
        }
    }
}

function getHost() {
    if (!HOST) {
        throw new Error('HOST environment variable is not set')
    }
    return HOST
}

async function stop() {
    const api = ngrok.getApi()
    if (api) {
        const tunnels = await api.listTunnels()
        const tunnel = tunnels?.tunnels[0]
        if (tunnel) {
            await api?.stopTunnel(tunnel.name)
        }
    }
}

export const ngrokService = {
    init,
    getHost,
    stop
}
