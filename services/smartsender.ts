import axios from 'axios'

async function postMessages(messages: string[]) {
    if (!messages || !Array.isArray(messages) || messages.length === 0) {
        throw new Error('Messages must be a non-empty array')
    }

    const url = 'https://api.smartsender.com/v1/messages'
    const headers = {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${process.env.SMARTSENDER_API_KEY}`
    }

    const data = { messages }

    try {
        const response = await axios.post(url, data, { headers })
        return response.data
    } catch (error) {
        console.error('Failed to post messages to SmartSender:', error)
        throw error
    }
}

export const smartSenderService = {
    postMessages
}
