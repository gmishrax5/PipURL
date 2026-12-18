const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8080'

export async function createShortUrl(url) {
  const res = await fetch(`${API_URL}/api/create/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ url }),
  })

  if (!res.ok) {
    throw new Error('Could not shorten that link.')
  }

  const shortUrl = await res.text()
  return shortUrl.trim()
}
