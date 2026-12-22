import { apiRequest } from './apiClient.js'

// Send a long URL to POST /api/create/ and return the generated short URL string.
export async function createShortUrl(url) {
  const payload = await apiRequest('/api/create/', {
    method: 'POST',
    body: { url },
    fallbackError: 'Could not shorten that link.',
  })

  const rawShortUrl =
    typeof payload === 'object' && payload !== null ? payload.shortUrl : payload
  const shortUrl = String(rawShortUrl || '').trim()

  if (!shortUrl) {
    throw new Error('Server did not return a short URL.')
  }

  return shortUrl
}
