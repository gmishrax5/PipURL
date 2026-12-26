import { ArrowUpRightIcon } from '../components/Icons';
import UrlShortener from '../components/UrlShortener';
import UsersUrls from '../components/UsersUrls';
import { useMyUrlsQuery } from '../queries/url.queries';
import { selectAuthUser } from '../store/authSlice';
import { useAppSelector } from '../store/hooks';
import { usePageSeo } from '../utils/seo';
import { getShareableShortUrl } from '../utils/shortUrl';

// Protected workspace (/dashboard):
// frosted KPI summary row backed by server-side account aggregates, composer, and links table.
function DashboardPage() {
  usePageSeo({
    title: 'Dashboard — PipURL',
    description: 'Create custom pipurl/ slugs and monitor real-time link click telemetry.',
    path: '/dashboard',
    noIndex: true,
  });

  const user = useAppSelector(selectAuthUser);
  const { data } = useMyUrlsQuery({ page: 1 });

  if (!user) return null;

  const urls = data?.urls ?? [];
  const totalLinks = data?.summary?.totalLinks ?? data?.pagination.total ?? urls.length;
  const totalClicks =
    data?.summary?.totalClicks ?? urls.reduce((sum, item) => sum + item.clicks, 0);
  const topLink =
    data?.summary !== undefined
      ? data.summary.topLink
      : urls.reduce<(typeof urls)[number] | null>(
          (best, item) => (!best || item.clicks > best.clicks ? item : best),
          null
        );

  return (
    <div className="animate-fade-rise mx-auto flex w-full max-w-5xl flex-col gap-6">
      <header className="flex flex-col gap-3 border-b border-white/8 pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.03] px-3 py-1 text-xs text-zinc-300">
            <span className="h-1.5 w-1.5 rounded-full bg-[#a3e635]" aria-hidden="true" />
            <span>Workspace</span>
          </div>
          <h1 className="font-display mt-3 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
            Welcome back, {user.name}
          </h1>
        </div>

        <p className="max-w-full truncate rounded-full border border-white/10 bg-white/[0.03] px-3.5 py-1.5 font-mono text-xs text-zinc-400">
          {user.email}
        </p>
      </header>

      {/* Frosted KPI Trio */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3" aria-label="Link metrics">
        <div className="glass-bevel rounded-2xl border border-white/10 bg-zinc-950/90 p-5">
          <p className="text-xs font-medium text-zinc-400">Total links</p>
          <p className="font-display mt-2 text-3xl font-semibold text-white tabular-nums">
            {totalLinks}
          </p>
          <p className="mt-1 text-xs text-zinc-500">Active in workspace</p>
        </div>

        <div className="glass-bevel rounded-2xl border border-white/10 bg-zinc-950/90 p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-zinc-400">Total clicks</p>
            <span className="h-1.5 w-1.5 rounded-full bg-[#a3e635]" aria-hidden="true" />
          </div>
          <p className="font-display mt-2 text-3xl font-semibold text-[#a3e635] tabular-nums">
            {totalClicks}
          </p>
          <p className="mt-1 text-xs text-zinc-500">Across all your links</p>
        </div>

        <div className="glass-bevel flex flex-col justify-between rounded-2xl border border-white/10 bg-zinc-950/90 p-5">
          <p className="text-xs font-medium text-zinc-400">Top performing</p>

          <div className="mt-2 flex items-center justify-between gap-2">
            <p className="font-mono truncate text-base font-semibold text-white">
              {topLink ? `pipurl/${topLink.short_code}` : '—'}
            </p>
            {topLink && (
              <a
                href={getShareableShortUrl(topLink.short_url, topLink.short_code)}
                target="_blank"
                rel="noreferrer"
                aria-label={`Open ${topLink.short_code}`}
                className="shrink-0 rounded-lg border border-white/10 bg-black p-1.5 text-zinc-400 transition hover:border-white/25 hover:text-white"
              >
                <ArrowUpRightIcon className="h-3.5 w-3.5" />
              </a>
            )}
          </div>

          <p className="mt-1 text-xs text-zinc-500">
            {topLink
              ? `${topLink.clicks} ${topLink.clicks === 1 ? 'click' : 'clicks'}`
              : 'Waiting for clicks'}
          </p>
        </div>
      </section>

      <section aria-label="Create custom short link">
        <UrlShortener />
      </section>

      <UsersUrls />
    </div>
  );
}

export default DashboardPage;
