import axios from 'axios'
import { Utils } from '../utils/utils'
import { ITelegramMessage } from '../utils/interfaces/telegram'

async function postMessage(contactId: string, message: ITelegramMessage) {
    if (!process.env.SMARTSENDER_API_KEY) {
        throw new Error('SMARTSENDER_API_KEY is not set in environment variables')
    }

    const url = `https://api.smartsender.com/v1/contacts/${contactId}/send`
    const headers = {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${process.env.SMARTSENDER_API_KEY}`
    }

    const data: any = {
        type: 'text',
        content: message.text,
        watermark: Date.now()
    }
    if (message.imageUrl) {
        // data.media = message.imageUrl
    }

    try {
        const response = await axios.post(url, data, { headers })
        return response.data
    } catch (error) {
        if (axios.isAxiosError(error)) {
            console.error('SmartSender API Error:', {
                status: error.response?.status,
                data: error.response?.data
            })
            console.error(error.response?.data?.error.description)
        } else {
            console.error('Unexpected Error:', error)
        }
        throw error
    }
}

async function postMessages(contactId: string, messages: ITelegramMessage[]) {
    if (!messages || !Array.isArray(messages) || messages.length === 0) {
        throw new Error('Messages must be a non-empty array')
    }

    for (const message of messages) {
        await postMessage(contactId, message)
        await Utils.sleep(1000)
    }
}

export const smartSenderService = {
    postMessage,
    postMessages
}
