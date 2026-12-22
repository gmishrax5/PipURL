import { apiRequest } from './apiClient.js'

// Send a long URL (and optional custom slug when logged in) to POST /api/create/.
export async function createShortUrl(input) {
  const body =
    typeof input === 'string'
      ? { url: input }
      : { url: input.url, ...(input.slug ? { slug: input.slug } : {}) }

  const payload = await apiRequest('/api/create/', {
    method: 'POST',
    body,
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

// Fetch all short URLs owned by the currently authenticated user
export async function getMyShortUrls() {
  const data = await apiRequest('/api/urls', {
    fallbackError: 'Could not load your short URLs.',
  })
  return data?.urls ?? []
}

// Delete a short URL owned by the currently authenticated user
export function deleteShortUrl(id) {
  return apiRequest(`/api/urls/${id}`, {
    method: 'DELETE',
    fallbackError: 'Could not delete that short URL.',
  })
}
