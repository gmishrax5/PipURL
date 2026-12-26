# PipURL — Complete System Internals & Architecture Manual (`system.md`)

> **Audience & Goal:** A complete, from-scratch technical guide explaining every layer of **PipURL** — browser rendering, Redux/TanStack state synchronization, Vercel edge rewrites, EC2 host Nginx + Docker Nginx load balancing, Node.js worker pools, Redis Lua batching, PostgreSQL SQL patterns, security defenses, failure modes, and operational commands. Reading this document end-to-end is enough to understand, debug, scale, or rebuild the entire system.

---

## 1. System Purpose & Core Architecture Philosophy

**PipURL** is an open-source, **100% TypeScript** URL shortener designed around three core engineering principles:

1. **Zero-Friction Public Shortening + Authenticated Workspace:**
   - Unauthenticated guests on `/` can shorten any valid `http://` or `https://` URL immediately (`7`-character NanoID code).
   - Signed-in users unlock custom vanity slugs (`3–30` chars), `/dashboard` analytics (total links, total clicks, top link, server-side search & sorting), and link deletion.
2. **Decoupled Hot Path (`GET /:id`) vs. Database Write Path:**
   - Redirects must never pay a `~95 ms` cross-region PostgreSQL round-trip on every click.
   - Hot links live in shared **Redis (`pipurl:url:<code>`)** across all backend replicas (`~28 ms` total response time including network RTT), while click increments accumulate inside a Redis Hash (`pipurl:clicks`) and batch-flush to PostgreSQL every **3 seconds** via a single `UNNEST` SQL update.
3. **Origin IP Privacy & Stateless Horizontal Scaling:**
   - Backend replicas store **zero local session or persistent URL state** (only short-lived in-memory caches and stateless JWT verification), allowing **4 replicas** behind an Nginx `least_conn` load balancer.
   - Browser requests never talk directly to the EC2 IP: **Vercel Edge Rewrites** proxy both `/api/*` calls and `/:code` redirects over HTTPS so the backend machine IP never appears in DevTools or copied short links.

### Full Production Request Topology

```mermaid
flowchart TB
    Browser["Browser / User Clicking https://pipurl.vercel.app/my-slug"]

    subgraph Edge["Vercel Edge Network (HTTPS / TLS Termination)"]
        Static["Static Files (/favicon.svg, /robots.txt, /assets/*)"]
        SPA["SPA Routes (/, /auth, /dashboard -> /index.html)"]
        ProxyAPI["API Rewrite (/api/* -> EC2 /api/*)"]
        ProxyCode["Short-Code Rewrite (/<code> -> EC2 /<code>)"]
    end

    subgraph EC2["AWS EC2 t3.micro (ap-south-1 Mumbai · 1 GB RAM + 2 GB Swap)"]
        HostNginx["Host Nginx (:80 -> 127.0.0.1:8080)"]
        DockerNginx["Docker Nginx LB (:8080 · upstream least_conn · keepalive 64)"]

        subgraph Replicas["4 Stateless Node.js 22 / Express 5 Containers"]
            S1["server-1 (DB_POOL_MAX=5)"]
            S2["server-2 (DB_POOL_MAX=5)"]
            S3["server-3 (DB_POOL_MAX=5)"]
            S4["server-4 (DB_POOL_MAX=5)"]
        end

        Redis[("Docker Redis 7 (:6379 bound to 127.0.0.1)\n128 MB · volatile-lfu · AOF")]
    end

    Neon[("Neon Serverless PostgreSQL (ap-southeast-1)\nPooled · users & short_urls")]

    Browser --> Static
    Browser --> SPA
    Browser --> ProxyAPI
    Browser --> ProxyCode

    ProxyAPI --> HostNginx
    ProxyCode --> HostNginx
    HostNginx --> DockerNginx

    DockerNginx --> S1 & S2 & S3 & S4
    S1 & S2 & S3 & S4 <-->|"MGET / SET EX / HINCRBY / Lua / Rate Limits"| Redis
    S1 & S2 & S3 & S4 <-->|"pg.Pool (max 20 conns total) + UNNEST Click Flush"| Neon
```

---

## 2. Edge Routing, Domain Layer & IP Privacy (`Vercel`)

### Why the Edge Proxy Exists
1. **Mixed Content Protection:** Browsers block `fetch()` calls from an `https://` site (`https://pipurl.vercel.app`) to a raw `http://` EC2 IP. Routing `/api/*` through Vercel keeps all client `fetch()` calls same-origin over HTTPS.
2. **Origin IP Privacy:** If EC2 returned `http://<EC2_PUBLIC_IP>/<code>` in `shortUrl`, the raw server IP would appear in Chrome DevTools (`Preview`/`Response` tabs) and every shared link. Routing short-code redirects through Vercel + setting `APP_URL=https://pipurl.vercel.app/` keeps the EC2 IP completely out of browser responses and shareable links.
3. **CORS Elimination:** Same-origin `/api/*` requests from `https://pipurl.vercel.app` avoid third-party cookie restrictions and cross-origin preflights.

### Exact Rule Order in `client/vercel.json`
Vercel evaluates `rewrites` **top-to-bottom (first match wins)** using `path-to-regexp`:

| Order | `source` | `destination` | Purpose |
| --- | --- | --- | --- |
| 1 | `/api/(.*)` | `http://<EC2_PUBLIC_IP>/api/$1` | Forwards all REST API requests to EC2 over HTTP behind the scenes. |
| 2 | `/auth` | `/index.html` | Serves React SPA directly so refreshing `/auth` never hits backend redirect lookup. |
| 3 | `/auth/(.*)` | `/index.html` | Covers `/auth/` trailing slash or nested auth subpaths. |
| 4 | `/dashboard` | `/index.html` | Serves React SPA directly so refreshing `/dashboard` stays on client router. |
| 5 | `/dashboard/(.*)` | `/index.html` | Covers `/dashboard/` subpaths. |
| 6 | `/([a-zA-Z0-9_-]+)` | `http://<EC2_PUBLIC_IP>/$1` | Proxies single-segment short codes (e.g. `/launch`, `/c--u3HS`) to EC2 for `302` redirects. Static files (`/favicon.svg`, `/robots.txt`, `/og-image.png`, `/assets/...`) contain dots `.` or `/` so they **never** match this rule. |
| 7 | `/(.*)` | `/index.html` | Final SPA catch-all (including `/`). |

**Vercel HTTP Headers Configured in `client/vercel.json`:**
- `/(auth|dashboard)`: `X-Robots-Tag: noindex, nofollow` (keeps private auth/dashboard pages out of search indexes).
- `/(.*\.(?:png|svg|ico|webmanifest))`: `Cache-Control: public, max-age=86400, stale-while-revalidate=604800`.
- `/(robots\.txt|sitemap\.xml)`: `Cache-Control: public, max-age=3600`.

### Client-Side IP Defense (`client/src/utils/shortUrl.ts`)
Even if a backend instance temporarily has a raw IPv4 `APP_URL`, `getShareableShortUrl(rawShortUrl, fallbackCode)`:
- Extracts the short code via `extractShortCode()`.
- When running on an HTTPS origin (`window.location.protocol === 'https:'`), detects if the returned link points to a raw IPv4 host (`/^\d{1,3}(?:\.\d{1,3}){3}$/`) or uses `http://`, and normalizes it to `${window.location.origin}/${code}` (`https://pipurl.vercel.app/<code>`).
- Used consistently across `UrlShortener.tsx`, `ShortUrlResult.tsx`, `UsersUrls.tsx`, and `DashboardPage.tsx`.

---

## 3. Frontend Deep Dive (`PipURL/client/`)

### 3.1 Boot & Provider Hierarchy (`client/src/main.tsx`)
The React 19 application mounts inside `<StrictMode>` with three layered providers:

```text
<Provider store={store}>                 ── Redux Toolkit (Global Auth Session State)
  <QueryClientProvider client={...}>     ── TanStack Query (Server Data, Caching, Mutations)
    <RouterProvider router={router}      ── TanStack Router (Type-Safe Routes, Guards, Loaders)
      context={{ store, queryClient }} />
  </QueryClientProvider>
</Provider>
```

**Router Configuration (`main.tsx`):**
- `defaultPreload: 'intent'` + `defaultPreloadDelay: 50`: hovering/focusing a `<Link>` begins preloading lazy route chunks and data loaders after `50 ms`.
- TypeScript `declare module '@tanstack/react-router' { interface Register { router: typeof router } }` enables compile-time checking of route paths, search params (`?redirect=`), and `<Link>` targets.
- `defaultNotFoundComponent: NotFoundFallback`, `defaultErrorComponent: ErrorFallback`.

### 3.2 Clean State Separation (No Duplication)

| State Layer | Owner | Exact Contents | What It Deliberately Excludes |
| --- | --- | --- | --- |
| **Global Auth Session** | Redux Toolkit (`store/authSlice.ts`, `store/store.ts`) | `{ user: User \| null, isAuthenticated: boolean, initialized: boolean }` | Passwords, JWT tokens (never in JS — stored in `HttpOnly` cookie), URL lists, loading/form states |
| **Server State & Caches** | TanStack Query (`queries/auth.queries.ts`, `queries/url.queries.ts`) | `['auth', 'me']` (`5 min` staleTime, `retry: false`) and `['urls', 'mine', { page, sort, search }]` (`30s` staleTime, `placeholderData`, `refetchOnWindowFocus: true`) | Local form inputs |
| **UI / Form Ephemeral State** | React Component `useState` / `useRef` | Controlled inputs, inline errors, 250ms search debounce, 1800ms copy badge timer, 3000ms delete confirmation timer | Global state |

> **Redux Security:** Redux DevTools is enabled in development only (`devTools: import.meta.env.DEV` in `store/store.ts`). Authentication tokens never enter `localStorage` or Redux state.

### 3.3 Typed API Client (`client/src/api/apiClient.ts` & `queryClient.ts`)
- **`API_URL` Resolution:** Uses `import.meta.env.VITE_API_URL` if defined; otherwise defaults to `'http://localhost:8080'` in `DEV` (`vite.config.ts` also proxies `/api` -> `http://localhost:8080`) and `''` (empty string -> same-origin `/api/...`) in production builds.
- **`credentials: 'include'`:** Sent by default on every API call so the `HttpOnly` `accessToken` cookie accompanies requests automatically.
- **Resilient `GET` Retries:** Idempotent `GET` requests automatically retry once (`maxAttempts = 2`) after an `800 ms` backoff if a transient network error, `502`, or `503` occurs. Mutating requests (`POST`, `DELETE`) never auto-retry (`maxAttempts = 1`) to avoid duplicate link creation.
- **Structured Error Class (`ApiError`):** Preserves HTTP status codes (used by guards/loaders to distinguish `401 Unauthorized` from transient `5xx`/offline errors).
- **In-Flight `/me` Deduplication (`client/src/api/user.api.ts`):** `getCurrentUser()` caches the active `inFlightUserRequest` Promise so simultaneous calls from router guards never send duplicate `GET /api/auth/me` requests; converts `401` cleanly to `null` (guest state) while rethrowing `5xx`/network errors.

### 3.4 Routing, Code Splitting & Guards (`client/src/routing/`, `client/src/utils/authGuards.ts`)

| Route | Component Loading | Guard & Loader Behavior |
| --- | --- | --- |
| `/` (`home.route.ts`) | Eager (`HomePage`) | Fast `0ms` first render; `root.route.ts` runs `void ensureAuthSession(context)` non-blockingly in the background. |
| `/auth` (`auth.route.ts`) | Lazy (`lazyRouteComponent`) | `validateSearch` sanitizes `?redirect` strictly to `'/' \| '/dashboard'` (blocks open redirects). `beforeLoad` runs `redirectIfAuthenticated`, forwarding signed-in users away from `/auth`. |
| `/dashboard` (`dashboard.route.ts`) | Lazy (`lazyRouteComponent`) | `beforeLoad` awaits `checkAuth` (redirects guests to `/auth?redirect=/dashboard`). `loader` preloads page 1 of `myUrlsQueryOptions`. If the cookie expires mid-session (`401` in loader), it dispatches `logout()`, resets Query caches, and redirects to `/auth?redirect=/dashboard`. |

### 3.5 Components & UX Flows
- **`Navbar.tsx`:** Adapts dynamically from Redux (`selectAuthUser`) + current route:
  - Guest: `Login` link.
  - Signed in on `/`: User initial badge + name, `Dashboard` pill, `Logout` button.
  - Signed in on `/dashboard`: User initial badge + name, `Logout` button.
  - `handleLogout()` executes `POST /api/auth/logout`, clears Redux + TanStack Query auth & URL caches, invalidates router context, and navigates cleanly.
- **`UrlShortener.tsx` + `UrlForm.tsx` + `ShortUrlResult.tsx`:**
  - Client-side validation validates `http://`/`https://` URLs and optional custom slugs (`^[a-zA-Z0-9_-]{3,30}$`, rejecting reserved words `api`, `auth`, `dashboard`, `health`, `ready`).
  - Custom slug input renders **only** when `isAuthenticated === true` (`showSlug={isAuthenticated}`).
  - Authenticated creations on `/` automatically navigate to `/dashboard` so newly created links appear immediately in the workspace list; anonymous creations render `ShortUrlResult` inline showing `pipurl/<code>`, compression percentage (`X% shorter`), Copy, and Visit buttons.
- **`DashboardPage.tsx` + `UsersUrls.tsx`:**
  - **KPI Trio:** Displays account-wide `Total links`, `Total clicks`, and `Top performing` link from the backend's `summary` payload (so totals remain accurate across pagination/search filters).
  - **Links Workspace:** Debounced (`250 ms`) server-side search (`?q=`), sort toggle (`newest` vs `clicks`), proportional click bar normalized against the current page's highest click link, clipboard copy via `getShareableShortUrl`, external visit link, and 2-click `Delete -> Confirm?` safety button (`3,000 ms` timeout reset).
- **SEO & Metadata (`client/index.html`, `client/src/utils/seo.ts`, `client/public/`):**
  - Canonical tags, Open Graph (`og:image`, `og:url`), Twitter cards, `WebSite` + `WebApplication` JSON-LD structured data (`pipurl.vercel.app`), `robots.txt` (disallowing `/auth`, `/dashboard`, `/api/`), `sitemap.xml`, and `usePageSeo` hook updating head meta tags dynamically per route without creating duplicates.

---

## 4. Infrastructure, Containers & Load Balancing

### 4.1 Multi-Stage Server Container (`server/Dockerfile` & `server/.dockerignore`)
1. **`.dockerignore` Exclusions:** Excludes `node_modules`, `dist`, `tests`, `coverage`, `.env`, `.env.*` (allowing `.env.example`), `.git`, `.gitignore`, and `*.log` — guaranteeing **zero secrets are ever baked into Docker image layers**.
2. **Stage 1 (`builder` — `node:22-alpine`):** Installs all dependencies (`npm ci`), copies `tsconfig.json` and `src/`, compiles TypeScript into `dist/` (`npm run build`), then strips devDependencies (`npm prune --omit=dev`).
3. **Stage 2 (`runner` — `node:22-alpine`):** Copies only `package*.json`, pruned production `node_modules`, and compiled `dist/`, sets `NODE_ENV=production`, switches to non-root `USER node`, exposes `8080`, and launches `CMD ["node", "dist/server.js"]`.

### 4.2 Docker Compose Cluster (`docker-compose.yml`)
All 4 backend replicas share the single pre-built image `pipurl-server:local` (`build: ./server`), reducing build RAM & disk overhead on `t3.micro`:

| Service | Image / Build | Ports | Key Settings & Healthcheck |
| --- | --- | --- | --- |
| **`redis`** | `redis:7-alpine` | `127.0.0.1:6379:6379` *(private to host only)* | `--maxmemory 128mb --maxmemory-policy volatile-lfu --appendonly yes`; named volume `pipurl_redis_data:/data`; healthcheck `redis-cli ping` (5s interval). |
| **`server-1`..`server-4`** | `pipurl-server:local` | Internal `8080/tcp` | `env_file: ./server/.env`; env overrides `REDIS_URL=redis://redis:6379`, `DB_POOL_MAX=${DB_POOL_MAX:-5}`, `APP_URL=${APP_URL:-http://localhost:8080/}`, `TRUST_PROXY=${TRUST_PROXY:-true}`, `COOKIE_SECURE=${COOKIE_SECURE:-false}`, `COOKIE_SAME_SITE=${COOKIE_SAME_SITE:-lax}`, `INSTANCE_ID=server-1..4`; healthcheck `wget -q -O /dev/null http://127.0.0.1:8080/api/ready` (10s interval, 15s start period). |
| **`nginx`** | `nginx:alpine` | `0.0.0.0:8080->8080/tcp` | Mounts `./nginx/nginx.conf:/etc/nginx/conf.d/default.conf:ro`; `depends_on` all 4 servers (`condition: service_healthy`); healthcheck `http://127.0.0.1:8080/api/health`. |

- Every service sets `restart: unless-stopped`, surviving unexpected crashes and auto-starting when Docker boots.
- **Important Compose Behavior:** `--env-file ./server/.env` is passed on CLI so `${VAR:-default}` variable substitutions in `docker-compose.yml` read EC2's `server/.env` values (`APP_URL=https://pipurl.vercel.app/`, `COOKIE_SECURE=true`, `COOKIE_SAME_SITE=none`, `TRUST_PROXY=3`) rather than falling back to localhost defaults.

### 4.3 Nginx Load Balancer (`nginx/nginx.conf`)
- **Balancing Algorithm (`least_conn`):** Routes each incoming request to whichever healthy server replica currently has the fewest active connections (falling back to weighted round-robin on ties).
- **Persistent Upstream Connections:** `keepalive 64;` paired with `proxy_http_version 1.1;` and `proxy_set_header Connection "";` avoids repeated TCP handshakes between Nginx and the 4 Express backends.
- **Forwarded Context & Safe Headers:** Preserves `Host`, `X-Real-IP`, `X-Forwarded-For`, and `X-Forwarded-Proto`; disables Location header rewriting (`proxy_redirect off;`).
- **Automatic Replica Failover:** `max_fails=3 fail_timeout=10s` per server + `proxy_next_upstream error timeout http_502 http_503 http_504; proxy_next_upstream_tries 2;` cleanly retries idempotent failures onto another healthy replica (never passing `429` or `4xx` as failures).

### 4.4 EC2 Host Setup Details
- **Host Nginx (`port 80`):** Proxies external port `80` traffic to `127.0.0.1:8080` (Docker Nginx LB), avoiding root-port conflicts inside rootless/containerized Compose and leaving Security Group rules minimal.
- **Swap File (`2 GB` at `/swapfile`):** Prevents OOM kills during `npm ci` + `tsc` TypeScript compilation and cushions traffic memory spikes on the `1 GB` RAM `t3.micro` instance.

---

## 5. Backend API Architecture (`PipURL/server/`)

### 5.1 Fail-Fast Environment Validation (`server/src/config/env.ts`)
Loads `.env` optionally via `dotenv.config` (never overwriting container `environment:` overrides), validates every variable with Zod v4 at import time, and crashes immediately on misconfiguration:
- `DATABASE_URL` / optional `DIRECT_URL`: must begin with `postgres://` or `postgresql://`.
- `REDIS_URL` (optional): must begin with `redis://` or `rediss://`; empty string transforms to `undefined` (activating single-node in-memory fallback).
- `DB_POOL_MAX`: integer `1..100` (default `10`; Compose sets `5` per replica = `20` total).
- `APP_URL`: valid `http://` or `https://` URL, auto-normalized with trailing `/`.
- `JWT_SECRET`: non-empty; **enforced `>= 32` characters when `NODE_ENV=production`**.
- `JWT_EXPIRES_IN`: duration string matching `/^\d+[smhd]?$/` (default `7d`).
- `CLIENT_URL`: comma-separated allowed origins (normalized without trailing `/`; defaults to `http://localhost:5173,http://127.0.0.1:5173`).
- `COOKIE_SAME_SITE` & `COOKIE_SECURE`: `COOKIE_SAME_SITE=none` requires `NODE_ENV=production` AND `COOKIE_SECURE=true`.
- `TRUST_PROXY`: accepts boolean (`true`/`false`), `0`, or hop count `1..10`. Behind `Vercel Edge -> Host Nginx -> Docker Nginx -> Express`, setting `TRUST_PROXY=3` allows `proxy-addr` to peel 3 proxy layers and resolve the real visitor IP instead of all users sharing the Docker gateway IP (`172.x.x.1`).

### 5.2 Express Application Pipeline (`server/src/app.ts`)
1. **Proxy Trust:** `app.set('trust proxy', env.trustProxy === true ? 1 : env.trustProxy)` (when `env.trustProxy !== false`).
2. **Security Headers:** `helmet()` sets CSP, `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, etc.
3. **Replica Tagging:** If `INSTANCE_ID` is defined, sets `X-Server-Id: <INSTANCE_ID>` on every response.
4. **Payload Caps:** `express.json({ limit: '16kb' })` and `express.urlencoded({ extended: true, limit: '16kb' })` prevent oversized-body DoS attacks.
5. **Dynamic CORS Whitelist:** Allows requests without `Origin` (server-to-server / `curl`), localhost origins in non-production, exact `CLIENT_URL` origins, AND **project-scoped Vercel preview regexes** (`buildVercelPreviewMatchers`, matching `^https://<project-slug>-[a-z0-9-]+\.vercel\.app$` while rejecting unrelated `.vercel.app` projects or subdomains). Rejects unknown origins with `403 ForbiddenError`.
6. **Health & Readiness Endpoints:**
   - `GET /`: service banner + optional `instance` ID + probe paths.
   - `GET /api/health`: fast synchronous `200` liveness check.
   - `GET /api/ready`: runs `Promise.all([checkDatabaseConnection(), checkRedisConnection()])`; returns `200 { status: 'ready', db: 'connected', redis: 'connected' | 'disabled', instance? }` or `503 { status: 'degraded' }`.
   - `GET /favicon.ico`: immediately returns `204` so browser icon requests never hit the `/:id` redirect lookup.
7. **Routes & Error Middleware:**
   - `/api/auth` (`auth.routes.ts`)
   - `/api/create` (`shortUrl.routes.ts`)
   - `/api/urls` (`url.routes.ts`)
   - `/:id` (`redirectRateLimiter` -> `redirectFromShortUrl`)
   - `notFoundHandler` (`404` `AppError`) -> `errorHandler` (`AppError`, `ZodError` -> `400`, invalid JSON -> `400`, PostgreSQL `22P02` invalid UUID -> `400`, PostgreSQL `23505` unique violation -> `409`, JWT errors -> `401`, fallback `500`).

### 5.3 Authentication & Off-Thread Cryptography
- **Validation (`validators/auth.validator.ts`):** Normalizes & lowercases email, enforces `2–80` char name, minimum `8` char password on signup, and **explicitly checks `!bcrypt.truncates(value)`** (rejecting `>72` UTF-8 byte passwords rather than silently truncating them).
- **Cookie & JWT (`middleware/auth.middleware.ts`, `utils/helper.ts`):**
  - `getAccessToken` extracts `accessToken` from `req.headers.cookie` (`decodeURIComponent`).
  - `verifyToken` verifies HS256 JWT; `uuidSchema` validates `decoded.id`; `findUserById` retrieves `{ id, name, email }` (checks a per-node `2,000`-entry `60s` LRU cache first!).
  - Invalid, expired, or orphaned cookies trigger `clearAuthCookie(res)` automatically.
  - `optionalAuthMiddleware` continues cleanly for guests (`req.user` undefined); `requireAuthMiddleware` throws `401 UnauthorizedError`.
- **Timing-Safe Login & Hash Upgrades (`service/auth.service.ts`):**
  - If email does not exist, runs `verifyPasswordOffThread(password, DUMMY_PASSWORD_HASH)` against a precomputed cost-12 hash so attacker timing probes cannot enumerate registered emails.
  - If stored hash uses `< 12` rounds, seamlessly re-hashes at cost `12` and updates PostgreSQL on successful login.
- **Worker Thread Pool (`utils/passwordPool.ts`):**
  - Bcrypt cost `12` takes `~140–250 ms` of CPU time per operation. Running it on Node's main event loop would freeze redirects (`GET /:id`) for everyone.
  - `passwordPool.ts` spawns an inline `worker_threads` pool capped at `MAX_POOL_SIZE = Math.min(4, Math.max(2, os.availableParallelism()))` (`2` workers per container on `2`-vCPU `t3.micro` = `8` workers across 4 containers), manages a FIFO `taskQueue`, `worker.unref()`s idle workers so they don't block shutdown, and falls back to `bcryptjs` async promises if worker creation fails.

### 5.4 URL Shortening, Redirects & Ownership (`controllers/shortUrl.controller.ts`, `service/shortUrl.service.ts`, `validators/shortUrl.validator.ts`)
- **Validation Rules:**
  - `url`: strict `http:` or `https:` protocol, normalized with `new URL(value).href`.
  - `slug`: optional; whitespace transforms to `undefined`; must match `/^[a-zA-Z0-9_-]{3,30}$/`; must not be in `RESERVED_SLUGS` (`api`, `auth`, `dashboard`, `health`, `ready`).
  - `q` search query: max `120` chars, LIKE wildcards `%`, `_`, `\` escaped via `escapeLikePattern` before `ILIKE`.
  - `limit`: `1..100` (default `50`), `page >= 1`, `sort`: `'newest' | 'clicks'`.
- **Creation (`createShortUrl`):**
  - Custom slug attempts 1 `INSERT` (`23505` -> `409 ConflictError`).
  - Auto-generated link uses `generateShortCode()` (`nanoid(7)`) with up to `5` collision retries.
  - On success, pre-warms Redis (`pipurl:url:<code>`) + local LRU immediately so the very first click never touches Postgres.
- **Dashboard Query (`listUserShortUrls`):**
  - If Redis or local click buffers have pending increments, awaits `flushClickBuffer({ waitForLock: true })` first so displayed click counts and `clicks`-sorted order are fresh!
  - Runs 4 parallel queries via `Promise.all` (`items`, filtered `count`, account-wide `totalLinks` + `SUM(clicks)`, and `topLink` using `(user_id, clicks DESC, created_at DESC)`).
- **Single-RTT Ownership Delete (`deleteUserShortUrl`):**
  - Uses one atomic PostgreSQL CTE:
    ```sql
    WITH target AS (SELECT id, user_id, short_code FROM short_urls WHERE id = $1::uuid),
    deleted AS (DELETE FROM short_urls WHERE id = $1::uuid AND user_id = $2::uuid RETURNING short_code)
    SELECT EXISTS(SELECT 1 FROM target) AS existed, (SELECT short_code FROM deleted) AS deleted_code
    ```
  - Differentiates `404 NotFoundError` (`!row.existed`) vs `403 ForbiddenError` (`row.existed && !row.deleted_code`) in a **single database round-trip**, then calls `evictRedirectCache(deleted_code)` across Redis so all 4 replicas immediately return `404`.

---

## 6. Distributed Caching, Click Batching & Rate Limiting (`Redis` + Fallback)

### 6.1 Redis Client (`server/src/cache/redisClient.ts`)
- Singleton lazy-initialized `ioredis` client created only when `REDIS_URL` is configured.
- Settings: `maxRetriesPerRequest: 2`, `enableReadyCheck: true`, `lazyConnect: true`, exponential `retryStrategy: attempt => Math.min(attempt * 200, 2_000)`.
- Rate-limits error log spam (`<= 1` error log per `10s`) so brief Redis blips never crash Node or flood logs.

### 6.2 Keyspace Design & Why `volatile-lfu` Matters (`server/src/cache/redirectCache.ts`)

| Redis Key | Data Type | TTL | Purpose & Eviction Behavior |
| --- | --- | --- | --- |
| `pipurl:url:<code>` | String (`fullUrl`) | `3600s` (1 hour) | Positive redirect cache. Evicted via **LFU** under `128 MB` cap when cold. |
| `pipurl:miss:<code>` | String (`"1"`) | `30s` | Negative cache blocking repeated DB lookups for 404/bot-scanned slugs. |
| `pipurl:clicks` | Hash (`code -> count`) | **None (Persistent)** | Accumulates click counts across all 4 replicas via `HINCRBY`. **Protected from `volatile-lfu` eviction because it has no TTL.** |
| `pipurl:lock:click_flush` | String (`uuid` token) | `2500 ms` (`PX NX`) | Distributed leader lock preventing multiple replicas from flushing simultaneously. |
| `pipurl:rl:auth:<ip>`, `:create:<ip>`, `:redirect:<ip>` | `rate-limit-redis` counters | Per window | Global rate-limit buckets shared across all 4 replicas. |

> **Why `volatile-lfu` instead of `allkeys-lru`:** With `volatile-lfu`, Redis **only** evicts keys that have a TTL (`pipurl:url:*`, `pipurl:miss:*`, `pipurl:rl:*`). `pipurl:clicks` has no TTL, ensuring buffered clicks are **never dropped** even when cache memory hits `128 MB`. Combined with `--appendonly yes` and `pipurl_redis_data`, buffered clicks even survive container restarts.

### 6.3 Redirect Hot Path, Singleflight & Click Flush Sequence

```mermaid
sequenceDiagram
    participant U as User
    participant N as Nginx LB
    participant S as Server Replica (1..4)
    participant R as Shared Redis
    participant PG as Neon PostgreSQL

    U->>N: GET /my-slug
    N->>S: Forward (least_conn + keepalive)
    S->>R: MGET pipurl:url:my-slug pipurl:miss:my-slug
    alt Cache Hit (Warm)
        R-->>S: fullUrl
        S--)R: HINCRBY pipurl:clicks my-slug 1 (async fire-and-forget)
        S-->>U: 302 Found -> Location: fullUrl (~28 ms)
    else Cache Cold
        S->>S: runSingleflightLookup(my-slug) [coalesces concurrent misses]
        S->>PG: SELECT full_url FROM short_urls WHERE short_code = $1 LIMIT 1
        alt Found in DB
            PG-->>S: fullUrl
            S->>R: Pipeline DEL miss + SET pipurl:url:my-slug EX 3600
            S--)R: HINCRBY pipurl:clicks my-slug 1
            S-->>U: 302 Found
        else Not Found
            S->>R: SET pipurl:miss:my-slug 1 EX 30
            S-->>U: 404 Not Found
        end
    end
```

**Atomic Lua Click Flush (every `3,000 ms` + before `/api/urls` + on shutdown):**
1. Replica attempts `SET pipurl:lock:click_flush <uuid> PX 2500 NX` (if `waitForLock: true` on dashboard read, waits `60 ms` and retries once if another replica is flushing).
2. Lock owner runs **`DRAIN_CLICKS_LUA`** (`HGETALL pipurl:clicks` + `DEL pipurl:clicks`) inside Redis atomically — concurrent `HINCRBY` calls arriving right after go cleanly into a fresh hash without lost clicks!
3. Updates PostgreSQL in **one query** regardless of how many links had clicks:
   ```sql
   UPDATE short_urls AS s
   SET clicks = s.clicks + batch.delta, updated_at = NOW()
   FROM UNNEST($1::text[], $2::int[]) AS batch(short_code, delta)
   WHERE s.short_code = batch.short_code
   ```
4. If PostgreSQL update fails, restores counts back via `redis.pipeline().hincrby(...)` so clicks aren't lost; always releases the lock only if its UUID token still matches (`RELEASE_LOCK_LUA`).

### 6.4 Fail-Open Distributed Rate Limiting (`server/src/middleware/rateLimit.middleware.ts`)
- `authRateLimiter`: `20 req / 15 min` per IP (`pipurl:rl:auth:`).
- `createUrlRateLimiter`: `60 req / 15 min` per IP (`pipurl:rl:create:`).
- `redirectRateLimiter`: `300 req / 1 min` per IP (`pipurl:rl:redirect:`).
- Uses `standardHeaders: 'draft-8'`, `legacyHeaders: false`, and **`passOnStoreError: true`** so if Redis ever hiccups transiently, legitimate traffic is **never blocked**.

---

## 7. Database Schema, Pooling & Graceful Lifecycle

### 7.1 PostgreSQL Schema (`server/src/db/schema.ts`)
- **`users`:**
  - `id`: `uuid` PK (`defaultRandom()`)
  - `name`: `varchar(80)` `notNull`
  - `email`: `varchar(255)` `notNull`, `unique`
  - `passwordHash`: `text` `notNull` (`password_hash`)
  - `createdAt`, `updatedAt`: `timestamptz` `defaultNow()` `notNull`
- **`short_urls`:**
  - `id`: `uuid` PK (`defaultRandom()`)
  - `fullUrl`: `text` `notNull` (`full_url`)
  - `shortCode`: `varchar(30)` `notNull`, `unique` (`short_code`)
  - `clicks`: `integer` `default(0)` `notNull`
  - `userId`: `uuid` nullable FK -> `users.id` (`ON DELETE CASCADE`)
  - `createdAt`, `updatedAt`: `timestamptz` `defaultNow()` `notNull`
  - **Composite Indexes:**
    - `short_urls_user_created_idx` on `(user_id, created_at DESC)` (accelerates newest-first paginated `/api/urls`).
    - `short_urls_user_clicks_idx` on `(user_id, clicks DESC, created_at DESC)` (accelerates clicks-sorted `/api/urls` & `topLink`).

### 7.2 Pool & Startup / Shutdown Lifecycle (`server/src/db/index.ts`, `server/src/server.ts`)
- **`pg.Pool` Configuration:** `max: env.dbPoolMax` (`5` × 4 replicas = `20` total pooled connections to Neon), `idleTimeoutMillis: 30_000`, `connectionTimeoutMillis: 15_000`, `keepAlive: true`, `keepAliveInitialDelayMillis: 10_000`, and `pool.on('error', ...)` so idle Neon serverless connection drops never crash Node.
- **Boot Sequence (`server.ts`):**
  1. `warnOnCrossSiteCookieMismatch()`
  2. `connectDatabaseWithRetry()` (`3` attempts, `1500 ms` delay — cushions Neon scale-to-zero cold wakes)
  3. `connectRedis()` (when `env.redisUrl` is set)
  4. `startClickFlushLoop()` (`3s` interval, `.unref()`d)
  5. Start Express HTTP server on `env.port`
- **Graceful Shutdown (`SIGINT` / `SIGTERM`):**
  1. `10,000 ms` force-exit safety timer (`unref()`d)
  2. `server.close(...)` stops accepting new connections and drains active requests
  3. `Promise.allSettled([stopAndFlushClickBuffer(), closePasswordPool()])` flushes final clicks to Neon and terminates bcrypt worker threads
  4. `Promise.allSettled([closeRedis(), closeDatabase()])` cleanly closes Redis and Postgres pools before `process.exit`

---

## 8. End-to-End Request Lifecycles

1. **Page Load (`/`) & Sign-In (`/auth`):**
   - Browser loads `/` -> `root.route.ts` calls non-blocking `GET /api/auth/me` (Vercel -> EC2) -> returns `401` if guest, hydrating `authSlice` `{ initialized: true, isAuthenticated: false }` without blocking hero paint.
   - User submits Login form -> `useLoginMutation()` -> `POST /api/auth/login` -> `passwordPool` verifies bcrypt cost-12 hash off-thread -> server signs JWT and sets `HttpOnly; Secure; SameSite=None` cookie `accessToken` -> Redux updates `user` & TanStack Query caches `['auth', 'me']` -> router navigates to `/` or `?redirect`.
2. **Shortening a Custom URL (`POST /api/create/`):**
   - User enters URL + slug -> client Zod-like check -> `POST https://pipurl.vercel.app/api/create/` -> Vercel proxies to EC2 -> `createUrlRateLimiter` (Redis) -> `optionalAuthMiddleware` -> `createShortUrlSchema` -> `INSERT INTO short_urls` -> pre-warm Redis `pipurl:url:<slug>` -> returns `{"shortUrl": "https://pipurl.vercel.app/<slug>"}` (zero EC2 IP exposed). Authenticated user navigates to `/dashboard`.
3. **Clicking a Short Link (`https://pipurl.vercel.app/<slug>`):**
   - Browser requests link -> Vercel `vercel.json` matches `/([a-zA-Z0-9_-]+)` -> proxies to EC2 Ubuntu Nginx (`:80`) -> Docker Nginx (`:8080`, `least_conn`) -> one of `server-1..4` -> `redirectRateLimiter` -> Redis `MGET` hit -> `HINCRBY pipurl:clicks` -> `302` redirect returned through Vercel to destination.
4. **Dashboard Load & Delete (`GET /api/urls`, `DELETE /api/urls/:id`):**
   - `dashboard.route.ts` loader calls `GET /api/urls` -> Express acquires `pipurl:lock:click_flush`, drains Redis clicks into Neon via `UNNEST`, executes 4 parallel indexed queries (`items`, count, account totals, top link), returns hydrated summary + rows.
   - Clicking `Delete -> Confirm?` calls `DELETE /api/urls/:id` -> 1-RTT SQL CTE verifies `user_id` ownership and deletes row -> `evictRedirectCache` removes `pipurl:url:<code>` & `pipurl:clicks` field and sets 30s `pipurl:miss:<code>` -> all 4 replicas return `404` immediately.

---

## 9. Testing Coverage & Production Benchmarks

### Automated Verification (`17` Server Tests + Strict Static Checks)
- **Server (`cd server`):** `tsc --noEmit`, `eslint .`, `prettier --check`, `tsx --test tests/**/*.test.ts` (**17 tests across 5 files**):
  - `tests/app.test.ts`: Vercel preview regex matching, JWT sign/verify, Helmet headers, CORS rejection/allow rules, `/api/health`, `/favicon.ico` `204`, malformed cookie clearing, `401` guards, `400` validation, `404` format.
  - `tests/cache.test.ts`: warm LRU hits, negative miss caching, eviction, `runSingleflightLookup` concurrent call coalescing.
  - `tests/env.test.ts`: `APP_URL` normalization, CORS origin parsing, production secret/SameSite guards, `REDIS_URL`, `DB_POOL_MAX`, boolean + numeric multi-hop `TRUST_PROXY`, `INSTANCE_ID`.
  - `tests/password.test.ts`: bcrypt cost 12 verify & off-thread `passwordPool` hash/verify execution.
  - `tests/validators.test.ts`: HTTP/HTTPS URL normalization, whitespace/unsafe protocol/reserved slug checks, UUID & pagination schemas, email normalization & 72-byte bcrypt caps, PG error helpers.
- **Client (`cd client`):** `tsc --noEmit`, `eslint .`, `prettier --check`, `vite build` (chunked `AuthPage` & `DashboardPage` bundles).

### Observed Production Benchmarks (AWS EC2 `ap-south-1` Cluster via India Network)
- **`GET /api/health` (`200` concurrent burst @ `25` concurrency):** **`518.9 req/sec`** (`0.39s`), `p50 = 34.0 ms`, `p95 = 87.1 ms`, `max = 97.9 ms`; balanced across `server-1..4` (`50/51/55/44`).
- **`GET /:slug` Redis-warm redirect (`20` sequential):** `p50 = 27.9 ms`, `p95 = 33.8 ms` (equal to raw network ping RTT).
- **`GET /:slug` Redis-warm burst (`80` @ `20` concurrency):** **`469.5 req/sec`** (`0.17s`), `p50 = 36.6 ms`, `p95 = 55.3 ms`; `100` redirects across `server-1..4` (`28/24/23/25`) flushed **100 exact clicks** to Neon DB.
- **`GET /api/ready` (DB + Redis ping):** `p50 = 94.5 ms`, `p95 = 231.2 ms` (cross-region Neon RTT).
- **HTTPS Proxy Verification:** `ec2IpFoundInResponses: false` on `/api/create/` & `/api/urls`; `https://pipurl.vercel.app/<slug>` returned `302` across all 4 replicas (`server-1`..`server-4`) and immediate `404` after delete.

### Bottlenecks & Scaling Path
1. **Per-IP Rate Limits (`429`):** Global Redis counters cap single IPs at `300 redirects/min`, `60 creates/15m`, `20 auth/15m`.
2. **`t3.micro` Burstable CPU & RAM:** Sustained `bcrypt` login storms exhaust burstable vCPU credits (`~8–14 logins/sec` burst); `1 GB RAM + 2 GB Swap` is the hard OOM limit (`restart: unless-stopped` auto-recovers containers).
3. **Redis Memory (`128 MB`):** Holds roughly `~400k–600k` cached links before `volatile-lfu` cleanly evicts cold TTL keys without losing `pipurl:clicks`.
4. **Next Scale Upgrades:** Upgrade EC2 instance (`t3.medium` / `c6i.large`) + raise Redis memory, colocate PostgreSQL in `ap-south-1` (Mumbai), or place a custom domain (e.g., `go.gouravv.me`) behind **Cloudflare Orange Cloud Proxy** so AWS Security Group can block direct origin access completely and remove the Vercel redirect proxy hop.

---

## 10. Operational Runbook (EC2 Cluster Management)

Run from `~/PipURL` on the AWS EC2 instance:

```sh
# Check status & health of all 6 containers
docker compose --env-file ./server/.env ps

# Watch live CPU / RAM per container
docker stats --no-stream

# View logs across Nginx and API replicas
docker compose --env-file ./server/.env logs -f --tail 50

# Deploy backend updates from GitHub without changing .env
git pull origin main
docker compose --env-file ./server/.env build server-1
docker compose --env-file ./server/.env up -d --force-recreate

# Inspect live Redis keys (local container)
docker exec -it pipurl-redis-1 redis-cli KEYS "pipurl:*"
docker exec -it pipurl-redis-1 redis-cli INFO memory | grep -E "used_memory_human|maxmemory_policy"

# Stop cluster cleanly (flushes buffered clicks to Neon during graceful shutdown)
docker compose --env-file ./server/.env down
```
