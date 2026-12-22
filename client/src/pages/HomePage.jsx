import { useEffect, useRef, useState } from 'react'
import { createShortUrl } from '../api/shortUrlApi.js'
import ShortUrlResult from '../components/ShortUrlResult.jsx'
import UrlForm from '../components/UrlForm.jsx'

// Main page where users paste a long URL, request a short link from the API,
// and copy the generated link to their clipboard.
function HomePage() {
  const [url, setUrl] = useState('')
  const [shortUrl, setShortUrl] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [copied, setCopied] = useState(false)
  // Store the "Copied!" reset timer ID so we can cancel it on re-copy or unmount
  const copyTimerRef = useRef(null)

  // Clear any pending timeout when the page unmounts to avoid timer leaks
  useEffect(() => {
    return () => {
      if (copyTimerRef.current) {
        window.clearTimeout(copyTimerRef.current)
      }
    }
  }, [])

  // Update URL input state and clear old error messages as the user edits
  function handleUrlChange(nextUrl) {
    setUrl(nextUrl)
    if (error) setError('')
  }

  // Validate the URL on the client, call POST /api/create/, and display the result
  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setShortUrl('')
    setCopied(false)

    // Only allow valid http:// or https:// URLs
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

  // Copy the generated short link and briefly show "Copied!" feedback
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
  )
}

export default HomePage
