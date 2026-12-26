import { useState } from 'react';
import { Link, useRouter, useRouterState } from '@tanstack/react-router';
import { useLogoutMutation } from '../queries/auth.queries';
import { selectAuthUser } from '../store/authSlice';
import { useAppSelector } from '../store/hooks';
import { ArrowUpRightIcon, BrandMark, GitHubIcon } from './Icons';
import VisitorCounter from './VisitorCounter';

const GITHUB_REPO_URL = 'https://github.com/gmishrax5/PipURL';
const CREATOR_URL = 'https://gouravv.me';

// Clean frosted top bar on #000000:
// Left: PipURL mark + subtle creator credit. Right: GitHub, conditional Dashboard on /, and Auth actions.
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
    <header className="sticky top-0 z-30 border-b border-white/8 bg-black/75 backdrop-blur-xl">
      <nav className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <Link
            to="/"
            className="group inline-flex shrink-0 items-center gap-2.5 text-white transition hover:opacity-90"
          >
            <BrandMark className="h-5 w-5 text-white transition-transform duration-200 group-hover:scale-105" />
            <span className="font-display text-lg font-semibold tracking-tight">PipURL</span>
          </Link>

          <span aria-hidden="true" className="hidden h-3.5 w-px bg-white/12 sm:inline-block" />

          <a
            href={CREATOR_URL}
            target="_blank"
            rel="noreferrer"
            className="hidden items-center gap-1 font-mono text-[11px] text-zinc-500 transition hover:text-zinc-200 sm:inline-flex"
          >
            <span>by</span>
            <span className="text-zinc-300">gouravv.me</span>
            <ArrowUpRightIcon className="h-3 w-3 text-zinc-600" />
          </a>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          <VisitorCounter />

          <a
            href={GITHUB_REPO_URL}
            target="_blank"
            rel="noreferrer"
            aria-label="PipURL GitHub repository"
            className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.03] px-3 py-1.5 text-xs font-medium text-zinc-300 transition hover:border-white/25 hover:bg-white/[0.07] hover:text-white"
          >
            <GitHubIcon className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">GitHub</span>
          </a>

          {user ? (
            <>
              <div className="hidden items-center gap-2 rounded-full border border-white/10 bg-white/[0.03] px-3 py-1 text-xs text-zinc-300 sm:inline-flex">
                <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[#a3e635]/20 font-mono text-[10px] font-semibold text-[#a3e635]">
                  {userInitial}
                </span>
                <span className="max-w-[110px] truncate">{user.name}</span>
              </div>

              {showDashboardLink && (
                <Link
                  to="/dashboard"
                  className="rounded-full bg-white/12 px-3.5 py-1.5 text-xs font-medium text-white transition hover:bg-white/20"
                >
                  Dashboard
                </Link>
              )}

              <button
                type="button"
                onClick={() => void handleLogout()}
                disabled={logoutMutation.isPending}
                className="cursor-pointer rounded-full border border-white/10 px-3.5 py-1.5 text-xs font-medium text-zinc-400 transition hover:border-white/25 hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
              >
                {logoutMutation.isPending ? 'Signing out...' : 'Log out'}
              </button>
            </>
          ) : (
            <Link
              to="/auth"
              className="rounded-full bg-white px-4 py-1.5 text-xs font-semibold text-black transition hover:bg-zinc-200"
            >
              Sign in
            </Link>
          )}
        </div>
      </nav>

      {logoutError && (
        <p
          className="border-t border-red-500/30 bg-red-950/60 px-4 py-2 text-center text-xs text-red-300"
          role="alert"
        >
          {logoutError}
        </p>
      )}
    </header>
  );
}

export default Navbar;
