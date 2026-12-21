const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8080'

export async function createShortUrl(url) {
  const res = await fetch(`${API_URL}/api/create/`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ url }),
  })

  const contentType = res.headers.get('content-type') || ''
  const payload = contentType.includes('application/json')
    ? await res.json()
    : await res.text()

  if (!res.ok) {
    const message = typeof payload === 'object' && payload !== null
      ? payload.error || payload.message
      : payload
    throw new Error(message || 'Could not shorten that link.')
  }

  if (typeof payload === 'object' && payload !== null) {
    return (payload.shortUrl || '').trim()
  }

  return String(payload).trim()
}
