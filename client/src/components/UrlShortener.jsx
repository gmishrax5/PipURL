import { useEffect, useRef, useState } from 'react'
import { useSelector } from 'react-redux'
import { useNavigate, useRouterState } from '@tanstack/react-router'
import { selectIsAuthenticated } from '../../store/slice/authSlice.js'
import { useCreateShortUrlMutation } from '../queries/auth.queries.js'
import ShortUrlResult from './ShortUrlResult.jsx'
import UrlForm from './UrlForm.jsx'

const SLUG_REGEX = /^[a-zA-Z0-9_-]{3,30}$/
const RESERVED_SLUGS = new Set(['api', 'auth', 'dashboard', 'health'])

// Reusable URL shortener panel shared by HomePage and DashboardPage.
// Only shows the custom slug input when the user is authenticated in Redux.
function UrlShortener() {
  const navigate = useNavigate()
  const pathname = useRouterState({ select: (state) => state.location.pathname })
  const isAuthenticated = useSelector(selectIsAuthenticated)
  const createMutation = useCreateShortUrlMutation()
  const [url, setUrl] = useState('')
  const [slug, setSlug] = useState('')
  const [shortUrl, setShortUrl] = useState('')
  const [error, setError] = useState('')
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

  function handleSlugChange(nextSlug) {
    setSlug(nextSlug)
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

    const trimmedSlug = isAuthenticated ? slug.trim() : ''
    if (trimmedSlug) {
      if (!SLUG_REGEX.test(trimmedSlug)) {
        setError('Custom slug must be 3-30 characters using letters, numbers, "-" or "_".')
        return
      }
      if (RESERVED_SLUGS.has(trimmedSlug.toLowerCase())) {
        setError('That custom slug is reserved.')
        return
      }
    }

    try {
      const created = await createMutation.mutateAsync({
        url: parsedUrl.href,
        slug: trimmedSlug || undefined,
      })
      setShortUrl(created)
      setUrl('')
      setSlug('')
      if (isAuthenticated && pathname !== '/dashboard') {
        await navigate({ to: '/dashboard' })
      }
    } catch (requestError) {
      setError(requestError.message || 'Could not connect to the server. Please try again.')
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
    <>
      <UrlForm
        url={url}
        onUrlChange={handleUrlChange}
        showSlug={isAuthenticated}
        slug={slug}
        onSlugChange={handleSlugChange}
        loading={createMutation.isPending}
        error={error}
        onSubmit={handleSubmit}
      />
      <ShortUrlResult shortUrl={shortUrl} copied={copied} onCopy={copyLink} />
    </>
  )
}

export default UrlShortener
