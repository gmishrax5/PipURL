import { useState } from 'react';
import { Link, useRouter, useRouterState } from '@tanstack/react-router';
import { useLogoutMutation } from '../queries/auth.queries';
import { selectAuthUser } from '../store/authSlice';
import { useAppSelector } from '../store/hooks';
import { ArrowUpRightIcon, BrandMark, GitHubIcon } from './Icons';

const GITHUB_REPO_URL = 'https://github.com/gmishrax5/PipURL';

// Top navigation bar with rounded pill geometry on pure black:
// includes open-source GitHub link, contextual Dashboard pill on /, and auth actions.
function Navbar() {
  const router = useRouter();
  const user = useAppSelector(selectAuthUser);
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const logoutMutation = useLogoutMutation();
  const [logoutError, setLogoutError] = useState('');
  const showDashboardLink = Boolean(user) && pathname === '/';
  const userInitial = user?.name.trim().charAt(0).toUpperCase() || 'U';

  // Clear cookie on server, reset Redux + Query caches, and sync router context
  async function handleLogout() {
    setLogoutError('');
    try {
      await logoutMutation.mutateAsync();
      if (pathname === '/') {
        await router.invalidate();
      } else {
        await router.navigate({ to: '/' });
      }
    } catch (error: unknown) {
      setLogoutError(
        error instanceof Error && error.message
          ? error.message
          : 'Could not log out. Please try again.'
      );
    }
  }

  return (
    <header className="sticky top-0 z-30 border-b border-white/10 bg-black/90 backdrop-blur-md">
      <nav className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
        <div className="flex items-center gap-3">
          <Link
            to="/"
            className="group inline-flex items-center gap-2.5 text-white transition hover:opacity-90"
          >
            <BrandMark className="h-6 w-6 text-white transition group-hover:rotate-[-6deg]" />
            <span className="font-display text-xl font-bold tracking-tight">PipURL</span>
          </Link>

          <a
            href={GITHUB_REPO_URL}
            target="_blank"
            rel="noreferrer"
            aria-label="View PipURL source code on GitHub"
            className="hidden items-center gap-1.5 rounded-full border border-white/12 bg-[#070709] px-3 py-1 font-mono text-[11px] text-zinc-400 transition hover:border-white/30 hover:text-white md:inline-flex"
          >
            <GitHubIcon className="h-3.5 w-3.5" />
            <span>Star on GitHub</span>
            <ArrowUpRightIcon className="h-3 w-3 text-zinc-500" />
          </a>
        </div>

        {/* Right side: GitHub on mobile + Dashboard (only when authenticated on /) + auth controls */}
        <div className="flex items-center gap-2 sm:gap-2.5">
          <a
            href={GITHUB_REPO_URL}
            target="_blank"
            rel="noreferrer"
            aria-label="PipURL GitHub repository"
            className="inline-flex items-center justify-center rounded-full border border-white/12 bg-[#070709] p-2 text-zinc-400 transition hover:border-white/30 hover:text-white md:hidden"
          >
            <GitHubIcon className="h-4 w-4" />
          </a>

          {user ? (
            <>
              <div className="hidden items-center gap-2 rounded-full border border-white/12 bg-[#070709] py-1 pr-3 pl-1.5 sm:inline-flex">
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#c8ff2e] font-mono text-[11px] font-bold text-black">
                  {userInitial}
                </span>
                <span className="max-w-[140px] truncate text-xs font-medium text-zinc-200">
                  {user.name}
                </span>
              </div>

              {showDashboardLink && (
                <Link
                  to="/dashboard"
                  className="rounded-full border border-[#c8ff2e]/45 bg-[#c8ff2e]/12 px-4 py-1.5 text-xs font-semibold text-[#c8ff2e] transition hover:bg-[#c8ff2e] hover:text-black"
                >
                  Dashboard
                </Link>
              )}

              <button
                type="button"
                onClick={() => void handleLogout()}
                disabled={logoutMutation.isPending}
                className="cursor-pointer rounded-full border border-white/14 bg-[#070709] px-4 py-1.5 text-xs font-medium text-zinc-300 transition hover:border-white/35 hover:text-white disabled:cursor-not-allowed disabled:opacity-50 sm:text-sm"
              >
                {logoutMutation.isPending ? 'Bye...' : 'Logout'}
              </button>
            </>
          ) : (
            <Link
              to="/auth"
              className="rounded-full bg-white px-5 py-1.5 text-xs font-semibold text-black transition hover:bg-[#c8ff2e] sm:text-sm"
            >
              Sign in
            </Link>
          )}
        </div>
      </nav>

      {/* Surface logout errors rather than failing silently */}
      {logoutError && (
        <p
          className="border-t border-red-500/30 bg-red-950/60 px-4 py-2 text-center font-mono text-xs text-red-300"
          role="alert"
        >
          {logoutError}
        </p>
      )}
    </header>
  );
}

export default Navbar;
