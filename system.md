<a id="top"></a>
 
<div align="center">
 
# ⚡ PipURL
 
### System Internals & Architecture Manual
 
*A from-scratch technical guide to every layer of the platform*
 
![TypeScript](https://img.shields.io/badge/TypeScript-100%25-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-22-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)
![Express](https://img.shields.io/badge/Express-5-000000?style=for-the-badge&logo=express&logoColor=white)
![React](https://img.shields.io/badge/React-19-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Neon-4169E1?style=for-the-badge&logo=postgresql&logoColor=white)
 
![Redis](https://img.shields.io/badge/Redis-7-DC382D?style=for-the-badge&logo=redis&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?style=for-the-badge&logo=docker&logoColor=white)
![Nginx](https://img.shields.io/badge/Nginx-Load_Balancer-009639?style=for-the-badge&logo=nginx&logoColor=white)
![Vercel](https://img.shields.io/badge/Vercel-Edge-000000?style=for-the-badge&logo=vercel&logoColor=white)
![AWS](https://img.shields.io/badge/AWS-EC2-FF9900?style=for-the-badge)
 
**[Architecture](#s1)** &nbsp;•&nbsp; **[Frontend](#s3)** &nbsp;•&nbsp; **[Backend](#s5)** &nbsp;•&nbsp; **[Caching](#s6)** &nbsp;•&nbsp; **[Benchmarks](#s9)** &nbsp;•&nbsp; **[Runbook](#s10)**
 
</div>
 
---
 
<div align="center">
 
| ⚡ Warm redirect | 🚀 Redirect burst | 🧩 Replicas | ⏱️ Click flush | ✅ Server tests |
| :---: | :---: | :---: | :---: | :---: |
| **~28 ms** p50 | **469.5** req/sec | **4** stateless | every **3 s** | **17** across 5 files |
 
</div>
 
> [!NOTE]
> **Audience & goal:** covers browser rendering, Redux/TanStack state synchronization, Vercel edge rewrites, EC2 host Nginx + Docker Nginx load balancing, Node.js worker pools, Redis Lua batching, PostgreSQL SQL patterns, security defenses, failure modes and operational commands. Reading it end-to-end is enough to understand, debug, scale or rebuild the entire system.
 
## 🗺️ Contents
 
| # | Section | What you will find |
| :---: | --- | --- |
| 01 | [System Purpose & Architecture](#s1) | Design principles and production topology |
| 02 | [Edge Routing & IP Privacy](#s2) | Vercel rewrites, headers, client-side IP defense |
| 03 | [Frontend Deep Dive](#s3) | Providers, state, API client, routing, UX flows |
| 04 | [Infrastructure & Load Balancing](#s4) | Docker, Compose, Nginx, EC2 host |
| 05 | [Backend API](#s5) | Env validation, pipeline, auth, URL logic |
| 06 | [Caching, Batching & Rate Limits](#s6) | Redis keyspace, hot path, atomic flush |
| 07 | [Database & Lifecycle](#s7) | Schema, pooling, startup and shutdown |
| 08 | [Request Lifecycles](#s8) | End-to-end walkthroughs |
| 09 | [Testing & Benchmarks](#s9) | Coverage, numbers, bottlenecks |
| 10 | [Operational Runbook](#s10) | EC2 cluster commands |
 
---
 
<a id="s1"></a>
 
## 🎯 01 · System Purpose & Core Architecture
 
**PipURL** is an open-source, **100% TypeScript** URL shortener built around three engineering principles.
 
### 🔓 Principle 1: Zero-friction shortening + authenticated workspace
 
| Visitor | Capabilities |
| --- | --- |
| **Guest** on `/` | Shorten any valid `http://` or `https://` URL immediately (`7`-character NanoID code) |
| **Signed-in user** | Custom vanity slugs (`3–30` chars), `/dashboard` analytics (total links, total clicks, top link, server-side search & sorting) and link deletion |
 
### ⚡ Principle 2: Hot path decoupled from the database write path
 
- Redirects (`GET /:id`) must never pay a `~95 ms` cross-region PostgreSQL round-trip on every click.
- Hot links live in shared **Redis** (`pipurl:url:<code>`) across all backend replicas (`~28 ms` total response time including network RTT).
- Click increments accumulate in a Redis Hash (`pipurl:clicks`) and batch-flush to PostgreSQL every **3 seconds** via a single `UNNEST` SQL update.
 
### 🛡️ Principle 3: Origin IP privacy & stateless horizontal scaling
 
- Backend replicas store **zero local session or persistent URL state** (only short-lived in-memory caches and stateless JWT verification), allowing **4 replicas** behind an Nginx `least_conn` load balancer.
- Browser requests never talk directly to the EC2 IP: **Vercel Edge Rewrites** proxy both `/api/*` calls and `/:code` redirects over HTTPS, so the backend IP never appears in DevTools or copied short links.
 
### 🌐 Full production request topology
 
```mermaid
flowchart TB
    Browser(["🧑‍💻 Browser clicking<br/>pipurl.vercel.app/my-slug"])
 
    subgraph Edge["▲ Vercel Edge Network · HTTPS / TLS termination"]
        Static["Static files<br/>/favicon.svg, /robots.txt, /assets/*"]
        SPA["SPA routes<br/>/, /auth, /dashboard → /index.html"]
        ProxyAPI["API rewrite<br/>/api/* → EC2 /api/*"]
        ProxyCode["Short-code rewrite<br/>/code → EC2 /code"]
    end
 
    subgraph EC2["☁️ AWS EC2 t3.micro · ap-south-1 Mumbai · 1 GB RAM + 2 GB swap"]
        HostNginx["Host Nginx<br/>:80 → 127.0.0.1:8080"]
        DockerNginx["Docker Nginx LB :8080<br/>least_conn · keepalive 64"]
 
        subgraph Replicas["4 stateless Node.js 22 / Express 5 containers"]
            S1["server-1<br/>DB_POOL_MAX=5"]
            S2["server-2<br/>DB_POOL_MAX=5"]
            S3["server-3<br/>DB_POOL_MAX=5"]
            S4["server-4<br/>DB_POOL_MAX=5"]
        end
 
        Redis[("Docker Redis 7<br/>127.0.0.1:6379<br/>128 MB · volatile-lfu · AOF")]
    end
 
    Neon[("Neon Serverless PostgreSQL<br/>ap-southeast-1 · pooled<br/>users & short_urls")]
 
    Browser --> Static & SPA & ProxyAPI & ProxyCode
    ProxyAPI --> HostNginx
    ProxyCode --> HostNginx
    HostNginx --> DockerNginx
    DockerNginx --> S1 & S2 & S3 & S4
    S1 & S2 & S3 & S4 <-->|"MGET / SET EX / HINCRBY / Lua / rate limits"| Redis
    S1 & S2 & S3 & S4 <-->|"pg.Pool (max 20 total) + UNNEST click flush"| Neon
 
    classDef client fill:#7c3aed,stroke:#5b21b6,color:#fff
    classDef vercel fill:#111827,stroke:#6b7280,color:#fff
    classDef proxy fill:#047857,stroke:#065f46,color:#fff
    classDef app fill:#1d4ed8,stroke:#1e40af,color:#fff
    classDef cache fill:#b91c1c,stroke:#991b1b,color:#fff
    classDef db fill:#0e7490,stroke:#155e75,color:#fff
 
    class Browser client
    class Static,SPA,ProxyAPI,ProxyCode vercel
    class HostNginx,DockerNginx proxy
    class S1,S2,S3,S4 app
    class Redis cache
    class Neon db
```

### 📂 Repository File Map

| Path | Responsibility |
| --- | --- |
| `docker-compose.yml` · `nginx/nginx.conf` | 6-container cluster (`redis`, `server-1..4`, `nginx`), LFU memory limit & `least_conn` LB |
| `client/vercel.json` | Edge proxy rewrites (`/api/*`, `/:code`), SPA routes (`/auth`, `/dashboard`) & cache headers |
| `client/src/main.tsx` · `RootLayout.tsx` | Redux + TanStack Query + TanStack Router bootstrap and Obsidian studio layout shell |
| `client/src/store/` · `queries/` · `routing/` | Auth slice, cached `/me` & `/urls` queries, non-blocking root auth & `/dashboard` guard |
| `client/src/utils/shortUrl.ts` · `seo.ts` | Client-side HTTPS/IPv4 short-URL normalizer and dynamic head metadata sync |
| `server/Dockerfile` · `src/server.ts` · `src/app.ts` | Multi-stage Alpine container, boot/shutdown drain, Express pipeline, CORS & readiness probes |
| `server/src/config/env.ts` · `db/` | Fail-fast Zod env config (`TRUST_PROXY` hops), Neon `pg.Pool` tuning & Drizzle schema |
| `server/src/cache/redisClient.ts` · `redirectCache.ts` | Dual-mode Redis LFU + local LRU fallback, singleflight cold lookup & Lua batched click flush |
| `server/src/utils/passwordPool.ts` · `middleware/` | Off-thread `worker_threads` bcrypt cost-12 pool, cookie JWT auth, rate limits & error mapper |
 
<p align="right"><a href="#top">↑ Back to top</a></p>
 
---
 
<a id="s2"></a>
 
## 🌍 02 · Edge Routing, Domain Layer & IP Privacy
 
### Why the edge proxy exists
 
| Benefit | How it works |
| --- | --- |
| 🔒 **Mixed content protection** | Browsers block `fetch()` calls from an `https://` site (`https://pipurl.vercel.app`) to a raw `http://` EC2 IP. Routing `/api/*` through Vercel keeps all client `fetch()` calls same-origin over HTTPS. |
| 🕵️ **Origin IP privacy** | If EC2 returned `http://<EC2_PUBLIC_IP>/<code>` in `shortUrl`, the raw IP would appear in Chrome DevTools (`Preview`/`Response` tabs) and every shared link. Routing redirects through Vercel + setting `APP_URL=https://pipurl.vercel.app/` keeps the IP out of browser responses and shareable links. |
| 🚫 **CORS elimination** | Same-origin `/api/*` requests from `https://pipurl.vercel.app` avoid third-party cookie restrictions and cross-origin preflights. |
 
### Rewrite rule order in `client/vercel.json`
 
> [!IMPORTANT]
> Vercel evaluates `rewrites` **top-to-bottom (first match wins)** using `path-to-regexp`.
 
| Order | `source` | `destination` | Purpose |
| :---: | --- | --- | --- |
| 1 | `/api/(.*)` | `http://<EC2_PUBLIC_IP>/api/$1` | Forwards all REST API requests to EC2 over HTTP behind the scenes |
| 2 | `/auth` | `/index.html` | Serves the React SPA so refreshing `/auth` never hits backend redirect lookup |
| 3 | `/auth/(.*)` | `/index.html` | Covers `/auth/` trailing slash or nested auth subpaths |
| 4 | `/dashboard` | `/index.html` | Serves the React SPA so refreshing `/dashboard` stays on the client router |
| 5 | `/dashboard/(.*)` | `/index.html` | Covers `/dashboard/` subpaths |
| 6 | `/([a-zA-Z0-9_-]+)` | `http://<EC2_PUBLIC_IP>/$1` | Proxies single-segment short codes (e.g. `/launch`, `/c--u3HS`) to EC2 for `302` redirects. Static files (`/favicon.svg`, `/robots.txt`, `/og-image.png`, `/assets/...`) contain `.` or `/`, so they **never** match |
| 7 | `/(.*)` | `/index.html` | Final SPA catch-all (including `/`) |
 
### HTTP headers configured in `client/vercel.json`
 
| Path pattern | Header | Why |
| --- | --- | --- |
| `/(auth\|dashboard)` | `X-Robots-Tag: noindex, nofollow` | Keeps private pages out of search indexes |
| `/(.*\.(?:png\|svg\|ico\|webmanifest))` | `Cache-Control: public, max-age=86400, stale-while-revalidate=604800` | Static asset caching |
| `/(robots\.txt\|sitemap\.xml)` | `Cache-Control: public, max-age=3600` | Crawler files |
 
### Client-side IP defense (`client/src/utils/shortUrl.ts`)
 
Even if a backend instance temporarily has a raw IPv4 `APP_URL`, `getShareableShortUrl(rawShortUrl, fallbackCode)`:
 
1. Extracts the short code via `extractShortCode()`.
2. On an HTTPS origin (`window.location.protocol === 'https:'`), detects whether the returned link points to a raw IPv4 host (`/^\d{1,3}(?:\.\d{1,3}){3}$/`) or uses `http://`.
3. Normalizes it to `${window.location.origin}/${code}` (`https://pipurl.vercel.app/<code>`).
 
It is used consistently across `UrlShortener.tsx`, `ShortUrlResult.tsx`, `UsersUrls.tsx` and `DashboardPage.tsx`.
 
<p align="right"><a href="#top">↑ Back to top</a></p>
 
---
 
<a id="s3"></a>
 
## 🎨 03 · Frontend Deep Dive (`PipURL/client/`)
 
### 3.1 Boot & provider hierarchy (`client/src/main.tsx`)
 
The React 19 application mounts inside `<StrictMode>` with three layered providers:
 
```text
<Provider store={store}>                      ── Redux Toolkit    (global auth session)
└─ <QueryClientProvider client={...}>         ── TanStack Query   (server data, caching, mutations)
   └─ <RouterProvider router={router}         ── TanStack Router  (type-safe routes, guards, loaders)
          context={{ store, queryClient }} />
```
 
**Router configuration:**
 
- `defaultPreload: 'intent'` + `defaultPreloadDelay: 50`: hovering or focusing a `<Link>` preloads lazy route chunks and data loaders after `50 ms`.
- `declare module '@tanstack/react-router' { interface Register { router: typeof router } }` enables compile-time checking of route paths, search params (`?redirect=`) and `<Link>` targets.
- `defaultNotFoundComponent: NotFoundFallback`, `defaultErrorComponent: ErrorFallback`.
 
### 3.2 Clean state separation (no duplication)
 
| State layer | Owner | Exact contents | Deliberately excludes |
| --- | --- | --- | --- |
| 🔑 **Global auth session** | Redux Toolkit (`store/authSlice.ts`, `store/store.ts`) | `{ user: User \| null, isAuthenticated: boolean, initialized: boolean }` | Passwords, JWT tokens (never in JS, stored in `HttpOnly` cookie), URL lists, loading/form states |
| 🗄️ **Server state & caches** | TanStack Query (`queries/auth.queries.ts`, `queries/url.queries.ts`) | `['auth', 'me']` (`5 min` staleTime, `retry: false`) and `['urls', 'mine', { page, sort, search }]` (`30s` staleTime, `placeholderData`, `refetchOnWindowFocus: true`) | Local form inputs |
| ✏️ **UI / form ephemeral state** | React `useState` / `useRef` | Controlled inputs, inline errors, 250ms search debounce, 1800ms copy badge timer, 3000ms delete confirmation timer | Global state |
 
> [!TIP]
> **Redux security:** Redux DevTools is enabled in development only (`devTools: import.meta.env.DEV` in `store/store.ts`). Authentication tokens never enter `localStorage` or Redux state.
 
### 3.3 Typed API client (`client/src/api/apiClient.ts` & `queryClient.ts`)
 
| Feature | Behavior |
| --- | --- |
| **`API_URL` resolution** | Uses `import.meta.env.VITE_API_URL` if defined; otherwise `'http://localhost:8080'` in `DEV` (`vite.config.ts` also proxies `/api` → `http://localhost:8080`) and `''` (same-origin `/api/...`) in production builds |
| **`credentials: 'include'`** | Sent by default on every API call so the `HttpOnly` `accessToken` cookie accompanies requests |
| **Resilient `GET` retries** | Idempotent `GET`s retry once (`maxAttempts = 2`) after `800 ms` on a transient network error, `502` or `503`. `POST`/`DELETE` never auto-retry (`maxAttempts = 1`) to avoid duplicate link creation |
| **`ApiError` class** | Preserves HTTP status codes, used by guards/loaders to distinguish `401` from transient `5xx`/offline errors |
| **`/me` deduplication** | `getCurrentUser()` (`client/src/api/user.api.ts`) caches the `inFlightUserRequest` Promise so simultaneous guard calls never send duplicate `GET /api/auth/me`; converts `401` to `null` (guest) and rethrows `5xx`/network errors |
 
### 3.4 Routing, code splitting & guards (`client/src/routing/`, `client/src/utils/authGuards.ts`)
 
| Route | Loading | Guard & loader behavior |
| --- | --- | --- |
| `/` (`home.route.ts`) | Eager (`HomePage`) | Fast `0ms` first render; `root.route.ts` runs `void ensureAuthSession(context)` non-blockingly in the background |
| `/auth` (`auth.route.ts`) | Lazy (`lazyRouteComponent`) | `validateSearch` sanitizes `?redirect` strictly to `'/' \| '/dashboard'` (blocks open redirects). `beforeLoad` runs `redirectIfAuthenticated`, forwarding signed-in users away |
| `/dashboard` (`dashboard.route.ts`) | Lazy (`lazyRouteComponent`) | `beforeLoad` awaits `checkAuth` (guests go to `/auth?redirect=/dashboard`). `loader` preloads page 1 of `myUrlsQueryOptions`. On mid-session cookie expiry (`401` in loader) it dispatches `logout()`, resets Query caches and redirects to `/auth?redirect=/dashboard` |
 
### 3.5 Components & UX flows
 
#### 🧭 `Navbar.tsx`
 
Adapts dynamically from Redux (`selectAuthUser`) + current route:
 
| State | Navbar shows |
| --- | --- |
| Guest | `Login` link |
| Signed in on `/` | User initial badge + name, `Dashboard` pill, `Logout` button |
| Signed in on `/dashboard` | User initial badge + name, `Logout` button |
 
`handleLogout()` executes `POST /api/auth/logout`, clears Redux + TanStack Query auth & URL caches, invalidates router context and navigates cleanly.
 
#### 🔗 `UrlShortener.tsx` + `UrlForm.tsx` + `ShortUrlResult.tsx`
 
- Client-side validation checks `http://`/`https://` URLs and optional custom slugs (`^[a-zA-Z0-9_-]{3,30}$`, rejecting reserved words `api`, `auth`, `dashboard`, `health`, `ready`).
- Custom slug input renders **only** when `isAuthenticated === true` (`showSlug={isAuthenticated}`).
- Authenticated creations on `/` navigate to `/dashboard` so new links appear immediately in the workspace list.
- Anonymous creations render `ShortUrlResult` inline showing `pipurl/<code>`, compression percentage (`X% shorter`), Copy and Visit buttons.
 
#### 📊 `DashboardPage.tsx` + `UsersUrls.tsx`
 
- **KPI trio:** account-wide `Total links`, `Total clicks` and `Top performing` link from the backend's `summary` payload (totals stay accurate across pagination/search filters).
- **Links workspace:** debounced (`250 ms`) server-side search (`?q=`), sort toggle (`newest` vs `clicks`), proportional click bar normalized against the current page's highest-click link, clipboard copy via `getShareableShortUrl`, external visit link and 2-click `Delete -> Confirm?` safety button (`3,000 ms` timeout reset).
 
#### 🔍 SEO & metadata (`client/index.html`, `client/src/utils/seo.ts`, `client/public/`)
 
Canonical tags, Open Graph (`og:image`, `og:url`), Twitter cards, `WebSite` + `WebApplication` JSON-LD (`pipurl.vercel.app`), `robots.txt` (disallowing `/auth`, `/dashboard`, `/api/`), `sitemap.xml`, and a `usePageSeo` hook that updates head meta tags per route without creating duplicates.
 
<p align="right"><a href="#top">↑ Back to top</a></p>
 
---
 
<a id="s4"></a>
 
## 🐳 04 · Infrastructure, Containers & Load Balancing
 
### 4.1 Multi-stage server container (`server/Dockerfile` & `server/.dockerignore`)
 
| Step | What happens |
| --- | --- |
| 🙈 **`.dockerignore`** | Excludes `node_modules`, `dist`, `tests`, `coverage`, `.env`, `.env.*` (allowing `.env.example`), `.git`, `.gitignore` and `*.log`, so **zero secrets are baked into image layers** |
| 🏗️ **Stage 1: `builder`** (`node:22-alpine`) | `npm ci` (all dependencies), copy `tsconfig.json` and `src/`, compile into `dist/` (`npm run build`), then `npm prune --omit=dev` |
| 🚢 **Stage 2: `runner`** (`node:22-alpine`) | Copy only `package*.json`, pruned production `node_modules` and `dist/`; set `NODE_ENV=production`; switch to non-root `USER node`; expose `8080`; `CMD ["node", "dist/server.js"]` |
 
### 4.2 Docker Compose cluster (`docker-compose.yml`)
 
All 4 backend replicas share one pre-built image, `pipurl-server:local` (`build: ./server`), reducing build RAM and disk overhead on `t3.micro`.
 
| Service | Image / build | Ports | Key settings & healthcheck |
| --- | --- | --- | --- |
| **`redis`** | `redis:7-alpine` | `127.0.0.1:6379:6379` *(private to host)* | `--maxmemory 128mb --maxmemory-policy volatile-lfu --appendonly yes`; volume `pipurl_redis_data:/data`; `redis-cli ping` (5s interval) |
| **`server-1`..`server-4`** | `pipurl-server:local` | internal `8080/tcp` | `env_file: ./server/.env`; overrides below; `wget -q -O /dev/null http://127.0.0.1:8080/api/ready` (10s interval, 15s start period) |
| **`nginx`** | `nginx:alpine` | `0.0.0.0:8080->8080/tcp` | Mounts `./nginx/nginx.conf:/etc/nginx/conf.d/default.conf:ro`; `depends_on` all 4 servers (`condition: service_healthy`); healthcheck `http://127.0.0.1:8080/api/health` |
 
**Replica environment overrides:**
 
```yaml
REDIS_URL: redis://redis:6379
DB_POOL_MAX: ${DB_POOL_MAX:-5}
APP_URL: ${APP_URL:-http://localhost:8080/}
TRUST_PROXY: ${TRUST_PROXY:-true}
COOKIE_SECURE: ${COOKIE_SECURE:-false}
COOKIE_SAME_SITE: ${COOKIE_SAME_SITE:-lax}
INSTANCE_ID: server-1   # server-1..4
```
 
Every service sets `restart: unless-stopped`, surviving unexpected crashes and auto-starting when Docker boots.
 
> [!WARNING]
> Pass `--env-file ./server/.env` on the CLI so the `${VAR:-default}` substitutions in `docker-compose.yml` read EC2's `server/.env` values (`APP_URL=https://pipurl.vercel.app/`, `COOKIE_SECURE=true`, `COOKIE_SAME_SITE=none`, `TRUST_PROXY=3`) instead of falling back to localhost defaults.
 
### 4.3 Nginx load balancer (`nginx/nginx.conf`)
 
| Concern | Configuration |
| --- | --- |
| ⚖️ **Balancing** | `least_conn`: routes to the healthy replica with the fewest active connections (weighted round-robin on ties) |
| 🔁 **Persistent upstreams** | `keepalive 64;` + `proxy_http_version 1.1;` + `proxy_set_header Connection "";` avoids repeated TCP handshakes |
| 📨 **Forwarded context** | Preserves `Host`, `X-Real-IP`, `X-Forwarded-For`, `X-Forwarded-Proto`; disables Location rewriting (`proxy_redirect off;`) |
| 🩹 **Failover** | `max_fails=3 fail_timeout=10s` per server + `proxy_next_upstream error timeout http_502 http_503 http_504; proxy_next_upstream_tries 2;` retries idempotent failures on another replica (never treats `429` or `4xx` as failures) |
 
### 4.4 EC2 host setup
 
- **Host Nginx (`port 80`):** proxies external port `80` to `127.0.0.1:8080` (Docker Nginx LB), avoiding root-port conflicts inside rootless/containerized Compose and keeping Security Group rules minimal.
- **Swap file (`2 GB` at `/swapfile`):** prevents OOM kills during `npm ci` + `tsc` compilation and cushions traffic memory spikes on the `1 GB` RAM `t3.micro`.
 
<p align="right"><a href="#top">↑ Back to top</a></p>
 
---
 
<a id="s5"></a>
 
## ⚙️ 05 · Backend API Architecture (`PipURL/server/`)
 
### 5.1 Fail-fast environment validation (`server/src/config/env.ts`)
 
Loads `.env` optionally via `dotenv.config` (never overwriting container `environment:` overrides), validates every variable with Zod v4 at import time, and crashes immediately on misconfiguration.
 
| Variable | Rule |
| --- | --- |
| `DATABASE_URL` / optional `DIRECT_URL` | Must begin with `postgres://` or `postgresql://` |
| `REDIS_URL` *(optional)* | Must begin with `redis://` or `rediss://`; empty string becomes `undefined` (single-node in-memory fallback) |
| `DB_POOL_MAX` | Integer `1..100` (default `10`; Compose sets `5` per replica = `20` total) |
| `APP_URL` | Valid `http://` or `https://` URL, auto-normalized with trailing `/` |
| `JWT_SECRET` | Non-empty; **`>= 32` characters enforced when `NODE_ENV=production`** |
| `JWT_EXPIRES_IN` | Matches `/^\d+[smhd]?$/` (default `7d`) |
| `CLIENT_URL` | Comma-separated origins, normalized without trailing `/` (default `http://localhost:5173,http://127.0.0.1:5173`) |
| `COOKIE_SAME_SITE` & `COOKIE_SECURE` | `COOKIE_SAME_SITE=none` requires `NODE_ENV=production` AND `COOKIE_SECURE=true` |
| `TRUST_PROXY` | Boolean, `0`, or hop count `1..10`. Behind `Vercel Edge -> Host Nginx -> Docker Nginx -> Express`, `TRUST_PROXY=3` lets `proxy-addr` peel 3 proxy layers and resolve the real visitor IP instead of the Docker gateway IP (`172.x.x.1`) |
 
### 5.2 Express application pipeline (`server/src/app.ts`)
 
```mermaid
flowchart LR
    Req(["Request"]) --> Trust["Proxy trust"] --> Helmet["Helmet"] --> Tag["X-Server-Id"] --> Cap["16 kb body cap"] --> Cors{"CORS allowed?"}
    Cors -->|no| Deny["403 ForbiddenError"]
    Cors -->|yes| Routes["Routes"] -.->|on error| Err["errorHandler"]
 
    classDef step fill:#1d4ed8,stroke:#1e40af,color:#fff
    classDef bad fill:#b91c1c,stroke:#991b1b,color:#fff
    class Req,Trust,Helmet,Tag,Cap,Cors,Routes step
    class Deny,Err bad
```
 
1. **Proxy trust:** `app.set('trust proxy', env.trustProxy === true ? 1 : env.trustProxy)` (when `env.trustProxy !== false`).
2. **Security headers:** `helmet()` sets CSP, `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, etc.
3. **Replica tagging:** if `INSTANCE_ID` is defined, sets `X-Server-Id: <INSTANCE_ID>` on every response.
4. **Payload caps:** `express.json({ limit: '16kb' })` and `express.urlencoded({ extended: true, limit: '16kb' })` prevent oversized-body DoS.
5. **Dynamic CORS whitelist:** allows requests without `Origin` (server-to-server / `curl`), localhost origins in non-production, exact `CLIENT_URL` origins and **project-scoped Vercel preview regexes** (`buildVercelPreviewMatchers`, matching `^https://<project-slug>-[a-z0-9-]+\.vercel\.app$` while rejecting unrelated `.vercel.app` projects or subdomains). Unknown origins get `403 ForbiddenError`.
 
#### 🩺 Health & readiness endpoints
 
| Endpoint | Behavior |
| --- | --- |
| `GET /` | Service banner + optional `instance` ID + probe paths |
| `GET /api/health` | Fast synchronous `200` liveness check |
| `GET /api/ready` | `Promise.all([checkDatabaseConnection(), checkRedisConnection()])`; `200 { status: 'ready', db: 'connected', redis: 'connected' \| 'disabled', instance? }` or `503 { status: 'degraded' }` |
| `GET /favicon.ico` | Immediate `204` so icon requests never hit the `/:id` lookup |
 
#### 🧵 Routes & error middleware
 
| Mount | Handler |
| --- | --- |
| `/api/auth` | `auth.routes.ts` |
| `/api/create` | `shortUrl.routes.ts` |
| `/api/urls` | `url.routes.ts` |
| `/:id` | `redirectRateLimiter` → `redirectFromShortUrl` |
| *unmatched* | `notFoundHandler` (`404` `AppError`) → `errorHandler` |
 
| Error | Status |
| --- | :---: |
| `ZodError`, invalid JSON, PostgreSQL `22P02` (invalid UUID) | `400` |
| JWT errors | `401` |
| PostgreSQL `23505` (unique violation) | `409` |
| `AppError` | its own status |
| Anything else | `500` |
 
### 5.3 Authentication & off-thread cryptography
 
#### ✅ Validation (`validators/auth.validator.ts`)
 
Normalizes and lowercases email, enforces `2–80` char name and minimum `8` char password on signup, and **explicitly checks `!bcrypt.truncates(value)`** (rejecting `>72` UTF-8 byte passwords rather than silently truncating them).
 
#### 🍪 Cookie & JWT (`middleware/auth.middleware.ts`, `utils/helper.ts`)
 
- `getAccessToken` extracts `accessToken` from `req.headers.cookie` (`decodeURIComponent`).
- `verifyToken` verifies the HS256 JWT; `uuidSchema` validates `decoded.id`; `findUserById` retrieves `{ id, name, email }` (checks a per-node `2,000`-entry `60s` LRU cache first).
- Invalid, expired or orphaned cookies trigger `clearAuthCookie(res)` automatically.
- `optionalAuthMiddleware` continues cleanly for guests (`req.user` undefined); `requireAuthMiddleware` throws `401 UnauthorizedError`.
 
#### ⏳ Timing-safe login & hash upgrades (`service/auth.service.ts`)
 
- If the email does not exist, runs `verifyPasswordOffThread(password, DUMMY_PASSWORD_HASH)` against a precomputed cost-12 hash so timing probes cannot enumerate registered emails.
- If the stored hash uses `< 12` rounds, re-hashes at cost `12` and updates PostgreSQL on successful login.
 
#### 🧠 Worker thread pool (`utils/passwordPool.ts`)
 
> [!IMPORTANT]
> Bcrypt cost `12` takes `~140–250 ms` of CPU per operation. On Node's main event loop it would freeze redirects (`GET /:id`) for everyone.
 
- Inline `worker_threads` pool capped at `MAX_POOL_SIZE = Math.min(4, Math.max(2, os.availableParallelism()))` (`2` workers per container on `2`-vCPU `t3.micro` = `8` across 4 containers).
- FIFO `taskQueue`; idle workers are `worker.unref()`d so they don't block shutdown.
- Falls back to `bcryptjs` async promises if worker creation fails.
 
### 5.4 URL shortening, redirects & ownership (`controllers/shortUrl.controller.ts`, `service/shortUrl.service.ts`, `validators/shortUrl.validator.ts`)
 
#### 📏 Validation rules
 
| Field | Rule |
| --- | --- |
| `url` | Strict `http:` or `https:`, normalized with `new URL(value).href` |
| `slug` | Optional; whitespace becomes `undefined`; `/^[a-zA-Z0-9_-]{3,30}$/`; not in `RESERVED_SLUGS` (`api`, `auth`, `dashboard`, `health`, `ready`) |
| `q` | Max `120` chars; LIKE wildcards `%`, `_`, `\` escaped via `escapeLikePattern` before `ILIKE` |
| `limit` / `page` / `sort` | `1..100` (default `50`) / `>= 1` / `'newest' \| 'clicks'` |
 
#### ➕ Creation (`createShortUrl`)
 
- Custom slug attempts 1 `INSERT` (`23505` → `409 ConflictError`).
- Auto-generated link uses `generateShortCode()` (`nanoid(7)`) with up to `5` collision retries.
- On success, pre-warms Redis (`pipurl:url:<code>`) + local LRU so the very first click never touches Postgres.
 
#### 📋 Dashboard query (`listUserShortUrls`)
 
- If Redis or local click buffers have pending increments, awaits `flushClickBuffer({ waitForLock: true })` first so click counts and `clicks`-sorted order are fresh.
- Runs 4 parallel queries via `Promise.all`: `items`, filtered `count`, account-wide `totalLinks` + `SUM(clicks)`, and `topLink` using `(user_id, clicks DESC, created_at DESC)`.
 
#### 🗑️ Single-RTT ownership delete (`deleteUserShortUrl`)
 
One atomic PostgreSQL CTE:
 
```sql
WITH target AS (
    SELECT id, user_id, short_code FROM short_urls WHERE id = $1::uuid
),
deleted AS (
    DELETE FROM short_urls
    WHERE id = $1::uuid AND user_id = $2::uuid
    RETURNING short_code
)
SELECT EXISTS(SELECT 1 FROM target) AS existed,
       (SELECT short_code FROM deleted) AS deleted_code
```
 
It distinguishes `404 NotFoundError` (`!row.existed`) from `403 ForbiddenError` (`row.existed && !row.deleted_code`) in a **single database round-trip**, then calls `evictRedirectCache(deleted_code)` across Redis so all 4 replicas immediately return `404`.
 
<p align="right"><a href="#top">↑ Back to top</a></p>
 
---
 
<a id="s6"></a>
 
## 🔥 06 · Distributed Caching, Click Batching & Rate Limiting
 
### 6.1 Redis client (`server/src/cache/redisClient.ts`)
 
- Singleton lazy-initialized `ioredis` client, created only when `REDIS_URL` is configured.
- Settings: `maxRetriesPerRequest: 2`, `enableReadyCheck: true`, `lazyConnect: true`, exponential `retryStrategy: attempt => Math.min(attempt * 200, 2_000)`.
- Rate-limits error log spam (`<= 1` error log per `10s`) so brief Redis blips never crash Node or flood logs.
 
### 6.2 Keyspace design (`server/src/cache/redirectCache.ts`)
 
| Redis key | Type | TTL | Purpose & eviction behavior |
| --- | --- | --- | --- |
| `pipurl:url:<code>` | String (`fullUrl`) | `3600s` | Positive redirect cache. Evicted via **LFU** under the `128 MB` cap when cold |
| `pipurl:miss:<code>` | String (`"1"`) | `30s` | Negative cache blocking repeated DB lookups for 404/bot-scanned slugs |
| `pipurl:clicks` | Hash (`code -> count`) | **None** | Accumulates clicks across all 4 replicas via `HINCRBY`. **No TTL, so protected from `volatile-lfu` eviction** |
| `pipurl:lock:click_flush` | String (`uuid` token) | `2500 ms` (`PX NX`) | Distributed leader lock preventing simultaneous flushes |
| `pipurl:rl:auth:<ip>`, `:create:<ip>`, `:redirect:<ip>` | `rate-limit-redis` counters | Per window | Global rate-limit buckets shared across all replicas |
 
> [!IMPORTANT]
> **Why `volatile-lfu` instead of `allkeys-lru`:** Redis **only** evicts keys that have a TTL (`pipurl:url:*`, `pipurl:miss:*`, `pipurl:rl:*`). `pipurl:clicks` has no TTL, so buffered clicks are **never dropped**, even when memory hits `128 MB`. With `--appendonly yes` and `pipurl_redis_data`, they also survive container restarts.
 
### 6.3 Redirect hot path, singleflight & click flush
 
```mermaid
sequenceDiagram
    autonumber
    participant U as User
    participant N as Nginx LB
    participant S as Server replica (1..4)
    participant R as Shared Redis
    participant PG as Neon PostgreSQL
 
    U->>N: GET /my-slug
    N->>S: Forward (least_conn + keepalive)
    S->>R: MGET pipurl:url:my-slug pipurl:miss:my-slug
    alt Cache hit (warm)
        R-->>S: fullUrl
        S--)R: HINCRBY pipurl:clicks my-slug 1 (fire-and-forget)
        S-->>U: 302 Found, Location fullUrl (~28 ms)
    else Cache cold
        S->>S: runSingleflightLookup(my-slug) coalesces concurrent misses
        S->>PG: SELECT full_url FROM short_urls WHERE short_code = $1 LIMIT 1
        alt Found in DB
            PG-->>S: fullUrl
            S->>R: Pipeline DEL miss + SET pipurl:url:my-slug EX 3600
            S--)R: HINCRBY pipurl:clicks my-slug 1
            S-->>U: 302 Found
        else Not found
            S->>R: SET pipurl:miss:my-slug 1 EX 30
            S-->>U: 404 Not Found
        end
    end
```
 
#### ⚛️ Atomic Lua click flush
 
Runs every `3,000 ms`, before `/api/urls`, and on shutdown.
 
1. **Lock:** replica attempts `SET pipurl:lock:click_flush <uuid> PX 2500 NX` (with `waitForLock: true` on dashboard reads, waits `60 ms` and retries once if another replica is flushing).
2. **Drain:** lock owner runs **`DRAIN_CLICKS_LUA`** (`HGETALL pipurl:clicks` + `DEL pipurl:clicks`) atomically. `HINCRBY` calls arriving right after go cleanly into a fresh hash.
3. **Write:** PostgreSQL is updated in **one query**, however many links had clicks:
 
   ```sql
   UPDATE short_urls AS s
   SET clicks = s.clicks + batch.delta, updated_at = NOW()
   FROM UNNEST($1::text[], $2::int[]) AS batch(short_code, delta)
   WHERE s.short_code = batch.short_code
   ```
 
4. **Recover & release:** if the update fails, counts are restored via `redis.pipeline().hincrby(...)`. The lock is always released only if its UUID token still matches (`RELEASE_LOCK_LUA`).
 
### 6.4 Fail-open distributed rate limiting (`server/src/middleware/rateLimit.middleware.ts`)
 
| Limiter | Limit per IP | Key prefix |
| --- | --- | --- |
| `authRateLimiter` | `20 req / 15 min` | `pipurl:rl:auth:` |
| `createUrlRateLimiter` | `60 req / 15 min` | `pipurl:rl:create:` |
| `redirectRateLimiter` | `300 req / 1 min` | `pipurl:rl:redirect:` |
 
Uses `standardHeaders: 'draft-8'`, `legacyHeaders: false` and **`passOnStoreError: true`**, so a transient Redis hiccup **never blocks** legitimate traffic.
 
<p align="right"><a href="#top">↑ Back to top</a></p>
 
---
 
<a id="s7"></a>
 
## 🗄️ 07 · Database Schema, Pooling & Graceful Lifecycle
 
### 7.1 PostgreSQL schema (`server/src/db/schema.ts`)
 
```mermaid
erDiagram
    users |o--o{ short_urls : owns
    users {
        uuid id PK "defaultRandom()"
        varchar name "80, notNull"
        varchar email UK "255, notNull"
        text password_hash "notNull"
        timestamptz created_at "defaultNow()"
        timestamptz updated_at "defaultNow()"
    }
    short_urls {
        uuid id PK "defaultRandom()"
        text full_url "notNull"
        varchar short_code UK "30, notNull"
        integer clicks "default 0, notNull"
        uuid user_id FK "nullable, ON DELETE CASCADE"
        timestamptz created_at "defaultNow()"
        timestamptz updated_at "defaultNow()"
    }
```
 
| Composite index | Columns | Accelerates |
| --- | --- | --- |
| `short_urls_user_created_idx` | `(user_id, created_at DESC)` | Newest-first paginated `/api/urls` |
| `short_urls_user_clicks_idx` | `(user_id, clicks DESC, created_at DESC)` | Clicks-sorted `/api/urls` and `topLink` |
 
### 7.2 Pool & startup / shutdown lifecycle (`server/src/db/index.ts`, `server/src/server.ts`)
 
**`pg.Pool` configuration:** `max: env.dbPoolMax` (`5` × 4 replicas = `20` total pooled connections to Neon), `idleTimeoutMillis: 30_000`, `connectionTimeoutMillis: 15_000`, `keepAlive: true`, `keepAliveInitialDelayMillis: 10_000`, and `pool.on('error', ...)` so idle Neon connection drops never crash Node.
 
#### 🟢 Boot sequence (`server.ts`)
 
1. `warnOnCrossSiteCookieMismatch()`
2. `connectDatabaseWithRetry()` (`3` attempts, `1500 ms` delay, cushioning Neon scale-to-zero cold wakes)
3. `connectRedis()` (when `env.redisUrl` is set)
4. `startClickFlushLoop()` (`3s` interval, `.unref()`d)
5. Start the Express HTTP server on `env.port`
 
#### 🔴 Graceful shutdown (`SIGINT` / `SIGTERM`)
 
1. `10,000 ms` force-exit safety timer (`unref()`d)
2. `server.close(...)` stops accepting new connections and drains active requests
3. `Promise.allSettled([stopAndFlushClickBuffer(), closePasswordPool()])` flushes final clicks to Neon and terminates bcrypt workers
4. `Promise.allSettled([closeRedis(), closeDatabase()])` closes Redis and Postgres pools before `process.exit`
 
<p align="right"><a href="#top">↑ Back to top</a></p>
 
---
 
<a id="s8"></a>
 
## 🔄 08 · End-to-End Request Lifecycles
 
### 🏠 Page load (`/`) & sign-in (`/auth`)
 
1. Browser loads `/`; `root.route.ts` calls non-blocking `GET /api/auth/me` (Vercel → EC2).
2. A guest gets `401`, hydrating `authSlice` with `{ initialized: true, isAuthenticated: false }` without blocking hero paint.
3. User submits the login form: `useLoginMutation()` → `POST /api/auth/login`.
4. `passwordPool` verifies the bcrypt cost-12 hash off-thread.
5. Server signs a JWT and sets the `HttpOnly; Secure; SameSite=None` cookie `accessToken`.
6. Redux updates `user`, TanStack Query caches `['auth', 'me']`, and the router navigates to `/` or `?redirect`.
 
### ✂️ Shortening a custom URL (`POST /api/create/`)
 
1. User enters URL + slug; client Zod-like check runs.
2. `POST https://pipurl.vercel.app/api/create/`; Vercel proxies to EC2.
3. `createUrlRateLimiter` (Redis) → `optionalAuthMiddleware` → `createShortUrlSchema`.
4. `INSERT INTO short_urls`, then pre-warm Redis `pipurl:url:<slug>`.
5. Returns `{"shortUrl": "https://pipurl.vercel.app/<slug>"}` (zero EC2 IP exposed).
6. Authenticated users navigate to `/dashboard`.
 
### 🖱️ Clicking a short link (`https://pipurl.vercel.app/<slug>`)
 
1. Vercel matches `/([a-zA-Z0-9_-]+)` in `vercel.json` and proxies to EC2.
2. Ubuntu Nginx (`:80`) → Docker Nginx (`:8080`, `least_conn`) → one of `server-1..4`.
3. `redirectRateLimiter` → Redis `MGET` hit → `HINCRBY pipurl:clicks`.
4. `302` redirect returns through Vercel to the destination.
 
### 📊 Dashboard load & delete (`GET /api/urls`, `DELETE /api/urls/:id`)
 
**Load**
 
1. `dashboard.route.ts` loader calls `GET /api/urls`.
2. Express acquires `pipurl:lock:click_flush` and drains Redis clicks into Neon via `UNNEST`.
3. Executes 4 parallel indexed queries (`items`, count, account totals, top link) and returns hydrated summary + rows.
 
**Delete**
 
1. `Delete -> Confirm?` calls `DELETE /api/urls/:id`.
2. A 1-RTT SQL CTE verifies `user_id` ownership and deletes the row.
3. `evictRedirectCache` removes `pipurl:url:<code>` and the `pipurl:clicks` field, and sets a 30s `pipurl:miss:<code>`.
4. All 4 replicas return `404` immediately.
 
<p align="right"><a href="#top">↑ Back to top</a></p>
 
---
 
<a id="s9"></a>
 
## 🧪 09 · Testing Coverage & Production Benchmarks
 
### Automated verification (17 server tests + strict static checks)
 
**Server** (`cd server`): `tsc --noEmit`, `eslint .`, `prettier --check`, `tsx --test tests/**/*.test.ts` (**17 tests across 5 files**)
 
| Test file | Covers |
| --- | --- |
| `tests/app.test.ts` | Vercel preview regex matching, JWT sign/verify, Helmet headers, CORS rules, `/api/health`, `/favicon.ico` `204`, malformed cookie clearing, `401` guards, `400` validation, `404` format |
| `tests/cache.test.ts` | Warm LRU hits, negative miss caching, eviction, `runSingleflightLookup` coalescing |
| `tests/env.test.ts` | `APP_URL` normalization, CORS origin parsing, production secret/SameSite guards, `REDIS_URL`, `DB_POOL_MAX`, boolean + numeric `TRUST_PROXY`, `INSTANCE_ID` |
| `tests/password.test.ts` | Bcrypt cost 12 verify and off-thread `passwordPool` hash/verify |
| `tests/validators.test.ts` | URL normalization, whitespace/unsafe protocol/reserved slug checks, UUID & pagination schemas, email normalization, 72-byte bcrypt cap, PG error helpers |
 
**Client** (`cd client`): `tsc --noEmit`, `eslint .`, `prettier --check`, `vite build` (chunked `AuthPage` & `DashboardPage` bundles)
 
### 📈 Observed production benchmarks
 
*AWS EC2 `ap-south-1` cluster, measured over an India network.*
 
| Scenario | Load | Throughput | p50 | p95 | Notes |
| --- | --- | --- | ---: | ---: | --- |
| `GET /api/health` | 200 requests @ 25 concurrency | **518.9 req/sec** (`0.39s`) | 34.0 ms | 87.1 ms | max `97.9 ms`; balanced `50/51/55/44` across `server-1..4` |
| `GET /:slug` (Redis-warm) | 20 sequential | n/a | 27.9 ms | 33.8 ms | Equal to raw network ping RTT |
| `GET /:slug` (Redis-warm burst) | 80 @ 20 concurrency | **469.5 req/sec** (`0.17s`) | 36.6 ms | 55.3 ms | `100` redirects (`28/24/23/25`) flushed **100 exact clicks** to Neon |
| `GET /api/ready` | DB + Redis ping | n/a | 94.5 ms | 231.2 ms | Cross-region Neon RTT |
 
**HTTPS proxy verification:** `ec2IpFoundInResponses: false` on `/api/create/` and `/api/urls`; `https://pipurl.vercel.app/<slug>` returned `302` across all 4 replicas and an immediate `404` after delete.
 
### 🚧 Estimated Capacity, Bottlenecks & Failure Stages

> [!NOTE]
> Throughput & latency numbers above are **directly measured** on the live EC2 cluster. The capacity and breaking-point thresholds below are **calculated engineering estimates** from `t3.micro` specs (`2` burstable vCPUs, `1 GB RAM + 2 GB swap`), `128 MB` Redis, and `DB_POOL_MAX=5` × 4 replicas (`20` conns).

| Metric / Dimension | Estimated Capacity (Current `t3.micro` Cluster) | Notes |
| --- | --- | --- |
| **Warm Redirects** | `~450–800 req/sec` burst · `~27k–48k req/min` · `~5M–15M+ / day` | `pipurl:clicks` batches into 1 `UNNEST` PostgreSQL update every `3s` |
| **DB Writes / Dashboard** | `~150–170 queries/sec` ceiling | `20` pooled conns ÷ `~120 ms` Neon cross-region RTT |
| **Bcrypt Cost-12 Logins** | `~8–14 logins/sec` peak burst | Off-thread `8` workers (`2`/replica) keep redirects fast; bounded by `2` EC2 vCPUs |
| **Redis Hot Link Capacity** | `~400k–600k` cached URLs in `128 MB` | Cold URLs (`EX 3600`) evict cleanly via `volatile-lfu` to Neon fallback |
| **Active Concurrent Users** | `~1,000–3,000` concurrent browsers (`~50k–150k+` DAU) | Steady mixed traffic before sustained CPU credit drain |

| Stage | Condition / Load | System Behavior | Crash? |
| :---: | --- | --- | :---: |
| **1** | `>300 redirects/min`, `>60 creates/15m`, or `>20 auth/15m` per IP | Redis-backed global rate limit returns `HTTP 429` | **No** (fail-open if Redis hiccups) |
| **2** | Sustained `bcrypt` login storm (`>20%` CPU `30+ min`) | AWS drains `t3.micro` CPU credits -> slower logins | **No** (throttled latency) |
| **3** | `>400k–600k` hot links in Redis (`128 MB` full) | `volatile-lfu` evicts TTL keys (`url:` / `miss:`); `pipurl:clicks` untouched | **No** (falls back to Neon) |
| **4** | `>20` slow DB queries stalled `>15s` | `connectionTimeoutMillis` returns `500`/`503`; Nginx routes healthy nodes | **No** (`pool.on('error')` guards) |
| **5** | Host memory (`1 GB RAM + 2 GB swap`) exhausted | Linux OOM killer restarts heaviest container (`502` blip, `unless-stopped` recovers) | **Container restart** (hard limit) |
 
**Next scale upgrades**
 
- Upgrade the EC2 instance (`t3.medium` / `c6i.large`) and raise Redis memory.
- Colocate PostgreSQL in `ap-south-1` (Mumbai).
- Or place a custom domain (e.g. `go.gouravv.me`) behind **Cloudflare Orange Cloud Proxy**, so the AWS Security Group can block direct origin access completely and remove the Vercel redirect proxy hop.
 
<p align="right"><a href="#top">↑ Back to top</a></p>
 
---
 
<a id="s10"></a>
 
## 🛠️ 10 · Operational Runbook
 
Run from `~/PipURL` on the AWS EC2 instance.
 
#### 🩺 Check status of all 6 containers
 
```sh
docker compose --env-file ./server/.env ps
```
 
#### 📊 Watch live CPU / RAM per container
 
```sh
docker stats --no-stream
```
 
#### 📜 View logs across Nginx and API replicas
 
```sh
docker compose --env-file ./server/.env logs -f --tail 50
```
 
#### 🚀 Deploy backend updates from GitHub (without changing `.env`)
 
```sh
git pull origin main
docker compose --env-file ./server/.env build server-1
docker compose --env-file ./server/.env up -d --force-recreate
```
 
#### 🔎 Inspect live Redis keys
 
```sh
docker exec -it pipurl-redis-1 redis-cli KEYS "pipurl:*"
docker exec -it pipurl-redis-1 redis-cli INFO memory | grep -E "used_memory_human|maxmemory_policy"
```
 
#### ⏹️ Stop the cluster cleanly (flushes buffered clicks to Neon)
 
```sh
docker compose --env-file ./server/.env down
```
 
<p align="right"><a href="#top">↑ Back to top</a></p>
 
---
 
<div align="center">
 
**⚡ PipURL** · Fast redirects, stateless replicas, clean architecture
 
</div>
 