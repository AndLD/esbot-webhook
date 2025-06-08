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

    try {
        const textData: any = {
            type: 'text',
            content: message.text,
            watermark: Date.now() + 100
        }

        if (message.imageUrl) {
            const imageData = {
                type: 'picture',
                media: message.imageUrl,
                watermark: Date.now()
            }
            await axios.post(url, imageData, { headers })
        }

        const response = await axios.post(url, textData, { headers })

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

async function getSourcePlatform(contactId: string) {
    if (!process.env.SMARTSENDER_API_KEY) {
        throw new Error('SMARTSENDER_API_KEY is not set in environment variables')
    }

    const url = `https://api.smartsender.com/v1/contacts/${contactId}/messages?page=1&limitation=1`
    const headers = {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${process.env.SMARTSENDER_API_KEY}`
    }

    try {
        const response = await axios.get(url, { headers })
        return response.data.collection[0].gate.channel.type
    } catch (error) {
        console.error('Error fetching source platform:', error)
        throw error
    }
}

export const smartSenderService = {
    postMessage,
    postMessages,
    getSourcePlatform
}
