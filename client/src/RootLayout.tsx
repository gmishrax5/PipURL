import { useEffect, useRef } from 'react';
import { Outlet } from '@tanstack/react-router';
import { ArrowUpRightIcon, GitHubIcon } from './components/Icons';
import Navbar from './components/Navbar';

const GITHUB_REPO_URL = 'https://github.com/gmishrax5/PipURL';
const CREATOR_URL = 'https://gouravv.me';

// Root layout rendered by rootRoute on a strict #000000 pure-black canvas.
// Features cursor-tracked etched gridlines and creator + GitHub ownership links.
function RootLayout() {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    let frameId = 0;
    const handleMove = (event: PointerEvent) => {
      if (event.pointerType === 'touch') return;
      const node = containerRef.current;
      if (!node) return;
      if (frameId) window.cancelAnimationFrame(frameId);
      frameId = window.requestAnimationFrame(() => {
        node.style.setProperty('--mx', `${event.clientX}px`);
        node.style.setProperty('--my', `${event.clientY}px`);
      });
    };

    window.addEventListener('pointermove', handleMove, { passive: true });
    return () => {
      window.removeEventListener('pointermove', handleMove);
      if (frameId) window.cancelAnimationFrame(frameId);
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className="relative flex min-h-screen flex-col overflow-x-hidden bg-black text-zinc-50"
    >
      {/* Pure black etched precision grid + subtle pointer highlight */}
      <div
        aria-hidden="true"
        className="bg-obsidian-grid pointer-events-none fixed inset-0 [mask-image:radial-gradient(ellipse_80%_70%_at_50%_18%,#000_42%,transparent_100%)]"
      />
      <div aria-hidden="true" className="bg-obsidian-spotlight pointer-events-none fixed inset-0" />

      <Navbar />

      <main className="relative z-10 mx-auto flex w-full max-w-6xl flex-1 flex-col px-4 py-8 sm:px-6 sm:py-11">
        <Outlet />
      </main>

      <footer className="relative z-10 border-t border-white/10 bg-black">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="flex flex-wrap items-center gap-2.5 text-xs text-zinc-500">
            <span className="font-display inline-flex items-center gap-2 font-semibold text-white">
              <span className="h-2 w-2 rounded-full bg-[#c8ff2e]" />
              PipURL
            </span>
            <span aria-hidden="true" className="text-zinc-700">
              ·
            </span>
            <span className="font-mono text-[11px]">clean links, zero noise</span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <a
              href={GITHUB_REPO_URL}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 rounded-full border border-white/14 bg-[#070709] px-3.5 py-1.5 font-mono text-[11px] text-zinc-300 transition hover:-translate-y-0.5 hover:border-white/35 hover:text-white"
            >
              <GitHubIcon className="h-3.5 w-3.5" />
              <span>gmishrax5/PipURL</span>
              <ArrowUpRightIcon className="h-3 w-3 text-zinc-500" />
            </a>

            <a
              href={CREATOR_URL}
              target="_blank"
              rel="noreferrer"
              className="group inline-flex items-center gap-2 rounded-full border border-[#c8ff2e]/35 bg-[#070709] px-3.5 py-1.5 text-xs text-zinc-300 transition hover:-translate-y-0.5 hover:border-[#c8ff2e] hover:text-white"
            >
              <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[#c8ff2e] font-mono text-[9px] font-bold text-black">
                G
              </span>
              <span>
                made by{' '}
                <span className="font-mono font-semibold text-[#c8ff2e] group-hover:underline">
                  gouravv.me
                </span>
              </span>
              <ArrowUpRightIcon className="h-3 w-3 text-[#c8ff2e]" />
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default RootLayout;
