import UrlShortener from '../components/UrlShortener';
import UsersUrls from '../components/UsersUrls';
import { useMyUrlsQuery } from '../queries/url.queries';
import { selectAuthUser } from '../store/authSlice';
import { useAppSelector } from '../store/hooks';

// Protected dashboard page (/dashboard):
// shows link metrics, the custom-slug Link Studio, and paginated user URLs.
function DashboardPage() {
  const user = useAppSelector(selectAuthUser);
  const { data } = useMyUrlsQuery(1);

  // Avoid flashing an empty view during logout transition
  if (!user) return null;

  const urls = data?.urls ?? [];
  const totalLinks = data?.pagination.total ?? urls.length;
  const hasMultiplePages = (data?.pagination.totalPages ?? 1) > 1;
  const totalClicks = urls.reduce((sum, item) => sum + item.clicks, 0);
  const topLink = urls.reduce<(typeof urls)[number] | null>(
    (best, item) => (!best || item.clicks > best.clicks ? item : best),
    null
  );

  return (
    <div className="animate-panel-enter mx-auto flex w-full max-w-4xl flex-col gap-6">
      <header className="flex flex-col gap-4 border-b border-white/10 pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="inline-flex items-center gap-2 rounded-full border border-white/12 bg-[#070709] px-3 py-1 font-mono text-[11px] uppercase tracking-wider text-zinc-300">
            <span className="h-2 w-2 rounded-full bg-[#c8ff2e]" />
            Your Link HQ
          </span>
          <h1 className="font-display mt-3 text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
            Hey, {user.name}.
          </h1>
        </div>

        <div className="max-w-full truncate rounded-full border border-white/12 bg-[#070709] px-4 py-2 font-mono text-xs text-zinc-400">
          {user.email}
        </div>
      </header>

      {/* Bento Telemetry Trio */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3" aria-label="Link metrics">
        <div className="rounded-3xl border border-white/12 bg-[#070709] p-5 transition hover:border-white/25">
          <p className="font-mono text-[10px] uppercase tracking-widest text-zinc-500">
            Links Created
          </p>
          <p className="font-display mt-2 text-4xl font-extrabold text-white">{totalLinks}</p>
          <p className="mt-1 font-mono text-[11px] text-zinc-600">Synced live</p>
        </div>

        <div className="rounded-3xl border border-white/12 bg-[#070709] p-5 transition hover:border-[#c8ff2e]/40">
          <p className="font-mono text-[10px] uppercase tracking-widest text-zinc-500">
            Total Clicks
          </p>
          <p className="font-display mt-2 text-4xl font-extrabold text-[#c8ff2e]">{totalClicks}</p>
          <p className="mt-1 font-mono text-[11px] text-zinc-600">
            {hasMultiplePages ? 'Latest page' : 'Across your links'}
          </p>
        </div>

        <div className="rounded-3xl border border-white/12 bg-[#070709] p-5 transition hover:border-white/25">
          <p className="font-mono text-[10px] uppercase tracking-widest text-zinc-500">
            MVP Shortcut
          </p>
          <p className="font-mono mt-3 truncate text-base font-semibold text-white">
            {topLink ? `/${topLink.short_code}` : '—'}
          </p>
          <p className="mt-1 font-mono text-[11px] text-zinc-500">
            {topLink
              ? `${topLink.clicks} ${topLink.clicks === 1 ? 'click' : 'clicks'}`
              : 'Waiting for clicks'}
          </p>
        </div>
      </section>

      <section className="rounded-3xl border border-white/15 bg-[#070709] p-6 sm:p-7">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3.5">
          <h2 className="font-display text-lg font-bold tracking-tight text-white">
            Drop a new link
          </h2>
          <span className="rounded-full border border-[#c8ff2e]/35 bg-[#c8ff2e]/10 px-3 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wider text-[#c8ff2e]">
            Custom Slug Ready
          </span>
        </div>

        <UrlShortener />
      </section>

      <UsersUrls />
    </div>
  );
}

export default DashboardPage;
