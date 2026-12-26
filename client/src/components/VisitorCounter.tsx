import { useEffect, useState } from 'react';
import { apiRequest } from '../api/apiClient';
import { EyeIcon } from './Icons';

const STORAGE_KEY = 'site_visitor_recorded';
const COUNT_CACHE_KEY = 'site_visitor_count';

let cachedCount: number | null = null;
let inflightPromise: Promise<number | null> | null = null;

type VisitorWindow = Window & {
  __siteVisitorPromise?: Promise<number | null>;
};

function readCachedCount(): number | null {
  try {
    const raw = window.localStorage.getItem(COUNT_CACHE_KEY);
    if (!raw) return null;
    const parsed = Number(raw);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
  } catch {
    return null;
  }
}

function writeStorageSafe(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Ignore storage write errors in restricted privacy contexts.
  }
}

function readVisitorRecordedFlag(): boolean {
  try {
    return window.localStorage.getItem(STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

async function resolveVisitorPayload(): Promise<number | null> {
  const isAlreadyCounted = readVisitorRecordedFlag();

  try {
    const data = await apiRequest<{ count?: unknown }>('/api/visitor', {
      method: isAlreadyCounted ? 'GET' : 'POST',
      credentials: 'omit',
      retry: false,
    });

    if (typeof data.count === 'number') {
      cachedCount = data.count;
      writeStorageSafe(COUNT_CACHE_KEY, String(data.count));
      if (!isAlreadyCounted) {
        writeStorageSafe(STORAGE_KEY, 'true');
      }
    }

    return cachedCount;
  } catch {
    return null;
  }
}

function fetchVisitorCount(): Promise<number | null> {
  if (cachedCount !== null) return Promise.resolve(cachedCount);
  if (inflightPromise) return inflightPromise;

  const prefetch = (window as VisitorWindow).__siteVisitorPromise;
  if (prefetch) {
    inflightPromise = prefetch
      .then((value) => {
        if (typeof value === 'number') {
          cachedCount = value;
          return value;
        }
        return resolveVisitorPayload();
      })
      .finally(() => {
        inflightPromise = null;
      });
    return inflightPromise;
  }

  inflightPromise = resolveVisitorPayload().finally(() => {
    inflightPromise = null;
  });

  return inflightPromise;
}

export interface VisitorCounterProps {
  className?: string;
  flushRight?: boolean;
  initialCount?: number | null;
}

// Deduplicated unique visitor counter pill matching the Obsidian Studio UI.
// Shares a single in-flight/prefetch request across multiple mounted instances (Navbar + Footer).
function VisitorCounter({
  className = '',
  flushRight = false,
  initialCount = null,
}: VisitorCounterProps) {
  const [count, setCount] = useState<number | null>(
    () => cachedCount ?? readCachedCount() ?? initialCount
  );
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    let active = true;

    void fetchVisitorCount().then((value) => {
      if (active && value !== null) {
        setCount(value);
      }
    });

    return () => {
      active = false;
    };
  }, []);

  const formattedCount = count !== null ? count.toLocaleString('en-IN') : '---';
  const visitWord = count === 1 ? 'visit' : 'visits';
  const accessibleLabel =
    count !== null ? `Unique visitors: ${formattedCount} ${visitWord}` : 'Unique visitors';

  return (
    <button
      type="button"
      aria-label={accessibleLabel}
      onClick={() => setExpanded((prev) => !prev)}
      onMouseLeave={() => setExpanded(false)}
      onBlur={() => setExpanded(false)}
      className={`group inline-flex h-7 w-fit cursor-pointer items-center border border-white/12 bg-white/[0.04] font-mono text-[11px] leading-none font-medium text-zinc-200 transition-[color,background-color,border-color,padding] duration-200 hover:border-white/25 hover:bg-white/[0.08] hover:text-white focus-visible:ring-2 focus-visible:ring-[#a3e635]/60 focus-visible:outline-none ${
        flushRight
          ? `rounded-l-full rounded-r-none border-r-0 pl-2.5 ${
              expanded ? 'pr-2.5' : 'pr-2 hover:pr-2.5 focus-visible:pr-2.5'
            }`
          : 'rounded-full px-2.5'
      } ${className}`}
    >
      <EyeIcon className="h-3.5 w-3.5 shrink-0 text-zinc-400 transition duration-200 group-hover:scale-105 group-hover:text-[#a3e635] motion-reduce:transition-none" />
      <span className="ml-1.5 tabular-nums">{formattedCount}</span>
      <span
        aria-hidden="true"
        className={`overflow-hidden font-sans font-normal whitespace-nowrap text-zinc-400 transition-[max-width,opacity,margin] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
          expanded
            ? 'ml-1.5 max-w-14 opacity-100'
            : 'ml-0 max-w-0 opacity-0 group-hover:ml-1.5 group-hover:max-w-14 group-hover:opacity-100 group-focus-visible:ml-1.5 group-focus-visible:max-w-14 group-focus-visible:opacity-100'
        }`}
      >
        {count !== null ? visitWord : 'loading'}
      </span>
    </button>
  );
}

export default VisitorCounter;
