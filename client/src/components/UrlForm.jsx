function UrlForm({ url, onUrlChange, loading, error, onSubmit }) {

    

    
    return (
    <form className="mt-6 flex flex-col gap-3" onSubmit={onSubmit}>
    <label className="text-sm font-medium text-gray-700" htmlFor="url-input">
        Paste a long URL
    </label>
    
    
    <input
        id="url-input" type="url" inputMode="url"  placeholder="https://example.com"
        value={url} onChange={(event) => onUrlChange(event.target.value)}
        disabled={loading} required
        className="w-full rounded-md border border-gray-300 px-3 py-2 text-gray-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-200 disabled:bg-gray-100"
    />
    
    
    <button
        className="rounded-md bg-blue-600 px-4 py-2 font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
        type="submit"
        disabled={loading || !url.trim()}
    >
        {loading ? 'Shortening...' : 'Shorten link'}
    </button>
    
    {error && <p className="text-sm text-red-600" role="alert">{error}</p>}
    
    
    </form>

)}

export default UrlForm
