import { Link } from '@tanstack/react-router';
import { ArrowRightIcon, ArrowUpRightIcon, GitHubIcon } from '../components/Icons';
import UrlShortener from '../components/UrlShortener';
import { selectAuthUser, selectIsAuthenticated } from '../store/authSlice';
import { useAppSelector } from '../store/hooks';

const GITHUB_REPO_URL = 'https://github.com/gmishrax5/PipURL';
const CREATOR_URL = 'https://gouravv.me';

// Home landing experience on pure #000000 black:
// focused hero typography, distraction-free Link Studio, and a balanced 3-card bento showcase.
function HomePage() {
  const user = useAppSelector(selectAuthUser);
  const isAuthenticated = useAppSelector(selectIsAuthenticated);

  return (
    <div className="my-auto flex w-full flex-col gap-9">
      {/* Focused Hero */}
      <section className="animate-panel-enter flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-2xl">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/14 bg-[#070709] px-3.5 py-1.5 text-xs text-zinc-300">
            <span className="h-2 w-2 rounded-full bg-[#c8ff2e]" />
            <span className="font-mono text-[11px] uppercase tracking-wider">
              Fast redirects · Custom slugs · Zero bloat
            </span>
          </div>

          <h1 className="font-display mt-5 text-4xl font-extrabold leading-[0.98] tracking-tight text-white sm:text-6xl">
            Drop the ugly URL.
            <span className="mt-1 block text-zinc-500">
              Own the{' '}
              <span className="relative inline-block text-white">
                <span className="relative z-10">shortcut</span>
                <span
                  aria-hidden="true"
                  className="absolute right-0 bottom-1 left-0 h-2.5 bg-[#c8ff2e]/30"
                />
              </span>
              .
            </span>
          </h1>
        </div>

        <p className="max-w-xs text-sm leading-relaxed text-zinc-400 lg:text-right">
          Turn chaotic links into crisp shortcodes in one snap — with vanity slugs and real-time
          click stats when you sign in.
        </p>
      </section>

      {/* Main Composer Console */}
      <section className="animate-panel-enter rounded-3xl border border-white/15 bg-[#070709] p-6 transition hover:border-white/25 sm:p-8">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-4">
          <div className="flex items-center gap-2.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#c8ff2e]" />
            <span className="font-display text-sm font-bold tracking-tight text-white">
              Link Studio
            </span>
          </div>

          <span className="rounded-full border border-white/12 bg-black px-3 py-1 font-mono text-[10px] uppercase tracking-wider text-zinc-400">
            {isAuthenticated ? 'Custom Slug Unlocked' : 'Guest Mode'}
          </span>
        </div>

        <UrlShortener />
      </section>

      {/* Balanced 3-Card Bento Grid */}
      <section
        aria-label="Features and project credits"
        className="animate-panel-enter grid grid-cols-1 gap-4 md:grid-cols-3"
      >
        {/* Card 1: Pipeline */}
        <div className="flex flex-col justify-between rounded-3xl border border-white/12 bg-[#070709] p-6 transition hover:border-white/25">
          <div className="flex items-center justify-between font-mono text-[11px] text-zinc-500">
            <span>WORKFLOW</span>
            <span className="rounded-full border border-[#c8ff2e]/30 bg-[#c8ff2e]/10 px-2 py-0.5 text-[10px] text-[#c8ff2e]">
              302 Edge
            </span>
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-2 font-mono text-xs">
            <span className="rounded-full border border-white/10 bg-black px-3 py-1 text-zinc-400">
              Paste
            </span>
            <ArrowRightIcon className="h-3.5 w-3.5 text-zinc-600" />
            <span className="rounded-full border border-white/15 bg-black px-3 py-1 text-white">
              Snap
            </span>
            <ArrowRightIcon className="h-3.5 w-3.5 text-zinc-600" />
            <span className="rounded-full border border-[#c8ff2e]/40 bg-[#c8ff2e]/10 px-3 py-1 text-[#c8ff2e]">
              Share
            </span>
          </div>

          <p className="mt-4 text-xs leading-relaxed text-zinc-400">
            Every click increments atomically in Neon PostgreSQL without slowing redirects.
          </p>
        </div>

        {/* Card 2: Access CTA */}
        <div className="flex flex-col justify-between rounded-3xl border border-white/12 bg-[#070709] p-6 transition hover:border-white/25">
          <div className="flex items-center justify-between font-mono text-[11px] text-zinc-500">
            <span>ACCOUNT PERKS</span>
            <span className={isAuthenticated ? 'text-[#c8ff2e]' : 'text-zinc-500'}>
              {isAuthenticated ? 'ONLINE' : 'FREE'}
            </span>
          </div>

          {isAuthenticated && user ? (
            <>
              <div className="mt-4">
                <h2 className="font-display text-xl font-bold text-white">
                  Yo {user.name}, you&apos;re in.
                </h2>
                <p className="mt-1 text-xs text-zinc-400">
                  Manage your custom slugs and watch live traffic spikes.
                </p>
              </div>
              <Link
                to="/dashboard"
                className="mt-5 inline-flex items-center gap-2 font-mono text-xs font-semibold text-[#c8ff2e] transition hover:underline"
              >
                Open Dashboard
                <ArrowRightIcon className="h-3.5 w-3.5" />
              </Link>
            </>
          ) : (
            <>
              <div className="mt-4">
                <h2 className="font-display text-xl font-bold text-white">Ditch random strings.</h2>
                <p className="mt-1 text-xs text-zinc-400">
                  Sign in once to claim custom handles like{' '}
                  <code className="text-zinc-200">/portfolio</code> and track clicks.
                </p>
              </div>
              <Link
                to="/auth"
                className="mt-5 inline-flex items-center gap-2 font-mono text-xs font-semibold text-white transition hover:text-[#c8ff2e]"
              >
                Claim custom slugs
                <ArrowRightIcon className="h-3.5 w-3.5" />
              </Link>
            </>
          )}
        </div>

        {/* Card 3: Creator & Open Source Showcase */}
        <div className="flex flex-col justify-between rounded-3xl border border-white/12 bg-[#070709] p-6 transition hover:border-[#c8ff2e]/40">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[11px] text-zinc-500">BUILT BY</span>
            <span className="rounded-full border border-white/10 bg-black px-2.5 py-0.5 font-mono text-[10px] text-zinc-400">
              Open Source
            </span>
          </div>

          <div className="mt-4 flex items-center gap-3">
            <div className="font-display flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#c8ff2e] text-lg font-extrabold text-black">
              G
            </div>
            <div className="min-w-0">
              <p className="font-display truncate text-base font-bold text-white">gouravv.me</p>
              <p className="font-mono truncate text-[11px] text-zinc-500">Full-stack TypeScript</p>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap gap-2">
            <a
              href={CREATOR_URL}
              target="_blank"
              rel="noreferrer"
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-white px-3 py-2 font-mono text-[11px] font-semibold text-black transition hover:bg-[#c8ff2e]"
            >
              <span>gouravv.me</span>
              <ArrowUpRightIcon className="h-3.5 w-3.5" />
            </a>

            <a
              href={GITHUB_REPO_URL}
              target="_blank"
              rel="noreferrer"
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full border border-white/15 bg-black px-3 py-2 font-mono text-[11px] text-zinc-200 transition hover:border-white/40 hover:text-white"
            >
              <GitHubIcon className="h-3.5 w-3.5" />
              <span>GitHub</span>
              <ArrowUpRightIcon className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>
      </section>
    </div>
  );
}

export default HomePage;
