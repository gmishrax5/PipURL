import UrlShortener from '../components/UrlShortener.jsx'

// Main landing page where users shorten links (custom slug appears only if signed in).
function HomePage() {
  return (
    <section className="w-full max-w-md rounded-lg border border-gray-200 bg-white p-6 shadow-sm">
      <h1 className="mb-2 text-center text-2xl font-bold">PipURL</h1>
      <UrlShortener />
    </section>
  )
}

export default HomePage
