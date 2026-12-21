import { useEffect, useRef, useState } from 'react'
import { createShortUrl } from '../api/shortUrlApi.js'
import ShortUrlResult from '../components/ShortUrlResult.jsx'
import UrlForm from '../components/UrlForm.jsx'

function HomePage() {
  const [url, setUrl] = useState('')
  const [shortUrl, setShortUrl] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [copied, setCopied] = useState(false)
  const copyTimerRef = useRef(null)

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) {
        window.clearTimeout(copyTimerRef.current)
      }
    }
  }, [])

  function handleUrlChange(nextUrl) {
    setUrl(nextUrl)
    if (error) setError('')
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setShortUrl('')
    setCopied(false)

    let parsedUrl
    try {
      parsedUrl = new URL(url.trim())
      if (!['http:', 'https:'].includes(parsedUrl.protocol)) throw new Error()
    } catch {
      setError('Enter a valid URL starting with http:// or https://')
      return
    }

    setLoading(true)
    try {
      setShortUrl(await createShortUrl(parsedUrl.href))
    } catch (requestError) {
      setError(requestError.message || 'Could not connect to the server. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(shortUrl)
      setCopied(true)
      if (copyTimerRef.current) {
        window.clearTimeout(copyTimerRef.current)
      }
      copyTimerRef.current = window.setTimeout(() => setCopied(false), 1800)
    } catch {
      setError('Could not copy the link. Select it and copy it instead.')
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-gray-100 px-4 py-8 text-gray-900">
      <section className="w-full max-w-md rounded-lg border border-gray-200 bg-white p-6 shadow-sm">
          <h1 className="mb-5 text-center text-2xl font-bold">PipURL</h1>
          <UrlForm
            url={url}
            onUrlChange={handleUrlChange}
            loading={loading}
            error={error}
            onSubmit={handleSubmit}
          />
          <ShortUrlResult shortUrl={shortUrl} copied={copied} onCopy={copyLink} />
      </section>
    </main>
  )
}

export default HomePage
