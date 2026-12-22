import FormField from './FormField.jsx'

// Controlled form component for entering a long URL and submitting it to be shortened.
function UrlForm({ url, onUrlChange, loading, error, onSubmit }) {
  return (
    <form className="mt-6 flex flex-col gap-3" onSubmit={onSubmit}>
      <FormField
        id="url-input"
        label="Paste a long URL"
        type="url"
        inputMode="url"
        placeholder="https://example.com"
        value={url}
        onChange={(event) => onUrlChange(event.target.value)}
        disabled={loading}
        required
      />

      {/* Disable submission while loading or when the input only contains spaces */}
      <button
        className="cursor-pointer rounded-md bg-blue-600 px-4 py-2 font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
        type="submit"
        disabled={loading || !url.trim()}
      >
        {loading ? 'Shortening...' : 'Shorten link'}
      </button>

      {/* Show validation or network errors returned by HomePage */}
      {error && (
        <p className="text-sm text-red-600" role="alert">
          {error}
        </p>
      )}
    </form>
  )
}

export default UrlForm
