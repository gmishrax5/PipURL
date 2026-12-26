import { Outlet } from '@tanstack/react-router';
import { ArrowUpRightIcon, GitHubIcon } from './components/Icons';
import Navbar from './components/Navbar';
import VisitorCounter from './components/VisitorCounter';

const GITHUB_REPO_URL = 'https://github.com/gmishrax5/PipURL';
const CREATOR_URL = 'https://gouravv.me';

// Pure #000000 obsidian studio shell with radial spotlight glow and clean creator/repo footer.
function RootLayout() {
  return (
    <div className="relative flex min-h-screen flex-col overflow-x-hidden bg-black text-zinc-100">
      <div
        aria-hidden="true"
        className="bg-studio-dots pointer-events-none fixed inset-0 [mask-image:radial-gradient(ellipse_68%_55%_at_50%_18%,#000_20%,transparent_100%)] opacity-75"
      />
      <div aria-hidden="true" className="bg-studio-spotlight pointer-events-none fixed inset-0" />

      <Navbar />

      <main className="relative z-10 mx-auto flex w-full max-w-6xl flex-1 flex-col px-4 py-8 sm:px-6 sm:py-12">
        <Outlet />
      </main>

      <footer className="relative z-10 border-t border-white/8 bg-black/90">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-5 text-xs text-zinc-500 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-display font-semibold text-zinc-200">PipURL</span>
            <span aria-hidden="true" className="text-zinc-800">
              ·
            </span>
            <a
              href={GITHUB_REPO_URL}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 text-zinc-400 transition hover:text-white"
            >
              <GitHubIcon className="h-3.5 w-3.5" />
              <span>gmishrax5/PipURL</span>
              <ArrowUpRightIcon className="h-3 w-3 text-zinc-600" />
            </a>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <VisitorCounter />

            <a
              href={CREATOR_URL}
              target="_blank"
              rel="noreferrer"
              className="group inline-flex items-center gap-1.5 text-zinc-400 transition hover:text-white"
            >
              <span>Crafted by</span>
              <span className="font-mono font-medium text-white underline decoration-[#a3e635]/60 underline-offset-4 transition group-hover:text-[#a3e635] group-hover:decoration-[#a3e635]">
                gouravv.me
              </span>
              <ArrowUpRightIcon className="h-3 w-3 text-zinc-600 transition group-hover:text-[#a3e635]" />
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default RootLayout;
