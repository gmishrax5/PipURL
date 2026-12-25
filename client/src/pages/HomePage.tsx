import { Link } from '@tanstack/react-router';
import { ArrowRightIcon } from '../components/Icons';
import UrlShortener from '../components/UrlShortener';
import { selectAuthUser, selectIsAuthenticated } from '../store/authSlice';
import { useAppSelector } from '../store/hooks';
import { usePageSeo } from '../utils/seo';

const EXAMPLE_HANDLES = [
  { handle: 'pipurl/github', clicks: '890 clicks', highlight: true },
  { handle: 'pipurl/portfolio', clicks: '241 clicks', highlight: false },
  { handle: 'pipurl/resume', clicks: '134 clicks', highlight: false },
] as const;

// Obsidian Studio landing page:
// centered spotlight hero + frosted Link Composer + asymmetric product visualization bento.
function HomePage() {
  usePageSeo({
    title: 'PipURL — Free URL Shortener with Custom Slugs & Analytics',
    description:
      'Shorten long URLs into clean pipurl/ links in milliseconds. Claim custom slugs, track real-time clicks, and manage links free — open source by gouravv.me.',
    path: '/',
  });

  const user = useAppSelector(selectAuthUser);
  const isAuthenticated = useAppSelector(selectIsAuthenticated);

  return (
    <div className="my-auto flex w-full flex-col gap-12 py-2 sm:gap-16 sm:py-6">
      {/* Spotlight Hero */}
      <section className="animate-fade-rise mx-auto flex w-full max-w-3xl flex-col items-center text-center">
        <div className="inline-flex items-center gap-2 rounded-full border border-white/12 bg-white/[0.04] px-3.5 py-1.5 text-xs text-zinc-300 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]">
          <span className="h-1.5 w-1.5 rounded-full bg-[#a3e635]" aria-hidden="true" />
          <span>Open-source link engine · Built for speed</span>
        </div>

        <h1 className="font-display mt-6 text-4xl font-semibold tracking-tight text-white sm:text-6xl sm:leading-[1.04]">
          Short links that feel{' '}
          <span className="bg-gradient-to-b from-white via-zinc-200 to-zinc-500 bg-clip-text text-transparent">
            effortless.
          </span>
        </h1>

        <p className="mt-4 max-w-xl text-sm leading-relaxed text-zinc-400 sm:text-base">
          Turn long, cluttered URLs into crisp{' '}
          <code className="font-mono text-zinc-200">pipurl/</code> links in milliseconds — with
          vanity slugs and live click analytics.
        </p>

        <div className="mt-8 w-full max-w-2xl text-left">
          <UrlShortener />
        </div>

        {isAuthenticated && user && (
          <Link
            to="/dashboard"
            className="mt-4 inline-flex items-center gap-1.5 text-xs text-zinc-400 transition hover:text-white"
          >
            <span>Signed in as {user.name} · Open your Dashboard</span>
            <ArrowRightIcon className="h-3.5 w-3.5" />
          </Link>
        )}
      </section>

      {/* Product Visualization Bento Showcase */}
      <section
        aria-label="Platform capabilities"
        className="animate-fade-rise mx-auto grid w-full max-w-5xl grid-cols-1 gap-4 md:grid-cols-12"
      >
        {/* Analytics Sparkline Showcase */}
        <div className="glass-bevel flex flex-col justify-between overflow-hidden rounded-2xl border border-white/10 bg-zinc-950/90 p-6 md:col-span-7">
          <div>
            <h2 className="font-display text-lg font-semibold tracking-tight text-white">
              Real-time click telemetry
            </h2>
            <p className="mt-1.5 max-w-md text-xs leading-relaxed text-zinc-400">
              Every redirect increments atomically in Neon PostgreSQL so analytics stay accurate
              without adding latency.
            </p>
          </div>

          <div className="mt-6 rounded-xl border border-white/8 bg-black p-4">
            <div className="flex items-center justify-between gap-2 font-mono text-xs">
              <span className="text-white">
                <span className="text-zinc-500">pipurl/</span>launch
              </span>
              <span className="rounded-full border border-[#a3e635]/25 bg-[#a3e635]/10 px-2.5 py-0.5 text-[11px] font-medium text-[#a3e635]">
                1,428 clicks
              </span>
            </div>

            <svg
              viewBox="0 0 360 72"
              fill="none"
              aria-hidden="true"
              className="mt-3 h-16 w-full overflow-visible"
            >
              <defs>
                <linearGradient id="sparkFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#a3e635" stopOpacity="0.24" />
                  <stop offset="100%" stopColor="#a3e635" stopOpacity="0" />
                </linearGradient>
              </defs>
              <line x1="0" y1="68" x2="360" y2="68" stroke="rgba(255,255,255,0.08)" />
              <line
                x1="0"
                y1="36"
                x2="360"
                y2="36"
                stroke="rgba(255,255,255,0.05)"
                strokeDasharray="3 3"
              />
              <path
                d="M0 58 C38 56, 56 42, 92 46 C128 50, 152 24, 188 28 C222 32, 248 16, 286 19 C316 21, 336 9, 360 6 L360 68 L0 68 Z"
                fill="url(#sparkFill)"
              />
              <path
                d="M0 58 C38 56, 56 42, 92 46 C128 50, 152 24, 188 28 C222 32, 248 16, 286 19 C316 21, 336 9, 360 6"
                stroke="#a3e635"
                strokeWidth="2"
                strokeLinecap="round"
              />
              <circle cx="360" cy="6" r="3.5" fill="#a3e635" />
            </svg>
          </div>
        </div>

        {/* Custom Branded Handles Stack */}
        <div className="glass-bevel flex flex-col justify-between rounded-2xl border border-white/10 bg-zinc-950/90 p-6 md:col-span-5">
          <div>
            <h2 className="font-display text-lg font-semibold tracking-tight text-white">
              Custom branded slugs
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">
              Sign in to claim readable shortcuts and manage them cleanly from your dashboard.
            </p>
          </div>

          <div className="mt-6 flex flex-col gap-2">
            {EXAMPLE_HANDLES.map((item) => (
              <div
                key={item.handle}
                className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 font-mono text-xs ${
                  item.highlight
                    ? 'border-[#a3e635]/35 bg-[#a3e635]/[0.06] text-white'
                    : 'border-white/8 bg-black text-zinc-300'
                }`}
              >
                <span className="truncate">{item.handle}</span>
                <span
                  className={`shrink-0 text-[11px] ${
                    item.highlight ? 'text-[#a3e635]' : 'text-zinc-500'
                  }`}
                >
                  {item.clicks}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}

export default HomePage;
