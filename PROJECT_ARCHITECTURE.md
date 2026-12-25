# PipURL — System Architecture, Workflows & Engineering Approach

> **Document Purpose:** Complete technical walkthrough of **PipURL** for team architecture discussions, onboarding, and planning the transition from MVP to a horizontally scalable production deployment.

---

## 1. Project Overview & Tech Stack

**PipURL** is a full-stack, 100% **TypeScript** URL shortener supporting anonymous link creation, authenticated custom slugs, click tracking, and a protected user dashboard.

| Layer | Technology Stack |
| --- | --- |
| **Frontend UI** | React 19, TypeScript, Vite 8, Tailwind CSS v4 |
| **Client Routing** | TanStack Router (`@tanstack/react-router`) — typed code-based routing with guards & preloading |
| **Client Server-State** | TanStack Query (`@tanstack/react-query`) — caching, deduplication, mutations, focus refetch |
| **Client Global Auth State** | Redux Toolkit (`@reduxjs/toolkit`) + React-Redux (`useAppDispatch`, `useAppSelector`) |
| **Backend Runtime & API** | Node.js 22 (ESM), TypeScript 6 (strict `NodeNext`), Express 5 |
| **Security & Hardening** | `helmet`, `express-rate-limit`, `16kb` body limits, `trust proxy`, Zod v4, `bcryptjs` (cost 12), `jsonwebtoken` (`HttpOnly` cookies) |
| **Database & ORM** | PostgreSQL (Neon serverless pooled) + Drizzle ORM (`pg`, `drizzle-orm`, `drizzle-kit`) |
| **Code Quality & Tests** | ESLint (`eslint.config.mjs`), Prettier, `tsc --noEmit`, `tsx --test` (`node:test`) |

---

## 2. Our Aim & Engineering Approach

### Core Aim
1. **Fast, frictionless public shortening:** Anyone visiting `/` can paste a URL and get a short link immediately without signing up.
2. **Value-added authenticated experience:** Registered users unlock custom slugs (`my-link`), a personal `/dashboard` to view click counts and manage/delete their links, and persistent login across reloads.
3. **Production-grade reliability & security:** Enforce strict end-to-end TypeScript, fail-fast configuration, safe password hashing, XSS-resistant session cookies, rate limiting, and clear separation between authentication (`401`) and ownership authorization (`403`).
4. **Scalability-ready design:** Keep backend instances **stateless** so they can sit behind a load balancer and scale horizontally with Redis caching in the next phase.

### Architectural Decisions & Why We Chose Them

| Decision | Approach Taken | Why |
| --- | --- | --- |
| **Monorepo & 100% TS** | Single `PipURL/` repo with `client/` and `server/`, zero manual `.js`/`.jsx` source files | Shared contract visibility, easier atomic PRs, and compile-time safety across both UI and API. (`eslint.config.mjs` remains `.mjs` for reliable native Node ESLint loading.) |
| **PostgreSQL + Drizzle ORM** | `pg.Pool` + Drizzle schema (`users`, `short_urls`) with UUID v4 PKs & composite index `(user_id, created_at DESC)` | Pure TypeScript schema with zero codegen binaries, clean relational integrity (`ON DELETE CASCADE`), and fast paginated dashboard queries on Neon pooled connections. |
| **Backend Layering** | `routes -> middleware -> controllers -> service -> db` | Clear separation of HTTP adapters, rate limiting, validation, business/DB logic, and schema without unnecessary wrapper layers. |
| **Validation** | Zod v4 schemas at boundaries (`env.ts`, `auth.validator.ts`, `shortUrl.validator.ts`) | Fails fast on bad startup env vars (`APP_URL` scheme, production `JWT_SECRET >= 32` chars, `COOKIE_SAME_SITE=none` only in production) and validates body, UUID params, and pagination queries. |
| **Password Security** | `bcryptjs` cost factor `12`, 72-byte UTF-8 check, precomputed dummy hash on unknown email, legacy round auto-upgrade | Prevents plain-text leaks, silent bcrypt truncation, and email-enumeration timing leaks without paying lazy dummy-hash latency on first miss. |
| **Session Storage** | `HttpOnly`, configurable `SameSite` JWT cookie (`accessToken`) — **never** stored in Redux or `localStorage` | Protects JWTs from XSS; Redux stores only safe `{ id, name, email }`. |
| **State Separation** | **Redux** for global auth session (`user`, `isAuthenticated`, `initialized`); **TanStack Query** for async server data & mutations (`['auth', 'me']`, `['urls', 'mine']`); **local state** for form inputs/errors | Avoids duplicate server caches and bloated Redux form boilerplate. |
| **Routing & Guards** | Code-based TanStack Router with `Register` module augmentation, `beforeLoad`, and `loader` preloading | End-to-end type-safe links/search params, no protected UI flashes, and clean mid-tab `401` handling. |

---

## 3. High-Level System Architecture

```mermaid
flowchart LR
    Browser["Browser (React + TS + Vite)"] -->|"Router Guards & Queries"| ClientLayer["Redux + TanStack Query + Router"]
    ClientLayer -->|"HTTP + HttpOnly Cookie (credentials: include)"| ExpressApp["Express 5 App"]

    subgraph Server["PipURL TypeScript Server"]
        ExpressApp --> Security["trust proxy + helmet + 16kb limits + CORS"]
        Security --> Probes["/api/health & /api/ready"]
        Security --> AuthRoute["/api/auth/* (authRateLimiter)"]
        Security --> CreateRoute["/api/create/ (createUrlRateLimiter)"]
        Security --> UrlRoute["/api/urls/*"]
        Security --> RedirectRoute["GET /:id"]

        AuthRoute --> Validate["Zod validateBody"]
        CreateRoute --> OptAuth["optionalAuthMiddleware"]
        OptAuth --> Validate
        UrlRoute --> ReqAuth["requireAuthMiddleware"]

        Validate --> AuthCtrl["auth.controller"]
        Validate --> ShortCtrl["shortUrl.controller"]
        ReqAuth --> ShortCtrl

        AuthCtrl --> AuthSvc["auth.service"]
        ShortCtrl --> ShortSvc["shortUrl.service"]
        RedirectRoute --> ShortCtrl

        AuthSvc --> Drizzle["Drizzle ORM (pg.Pool)"]
        ShortSvc --> Drizzle
        ExpressApp --> ErrMid["Central errorHandler"]
    end

    Drizzle --> Postgres[("PostgreSQL (Neon)")]
```

### Repository Structure

```text
PipURL/
├── README.md
├── PROJECT_ARCHITECTURE.md
├── client/
│   ├── .env.example
│   ├── .prettierrc
│   ├── eslint.config.mjs
│   ├── tsconfig.json
│   ├── vercel.json                   # SPA rewrite for /auth and /dashboard
│   ├── vite.config.ts
│   └── src/
│       ├── main.tsx                  # Provider + QueryClientProvider + RouterProvider + type registration
│       ├── RootLayout.tsx            # Shared flex layout (<Navbar /> + centered <Outlet />)
│       ├── vite-env.d.ts
│       ├── types/index.ts            # Shared interfaces (UUID id, PaginationMeta, RouterContext)
│       ├── store/
│       │   ├── authSlice.ts          # { user, isAuthenticated, initialized } + login/logout
│       │   ├── hooks.ts              # Typed useAppDispatch & useAppSelector
│       │   └── store.ts              # configureStore (DevTools in dev only)
│       ├── api/
│       │   ├── apiClient.ts          # Generic apiRequest<T> (credentials: include, ApiError)
│       │   ├── queryClient.ts        # Singleton TanStack QueryClient
│       │   ├── shortUrlApi.ts        # createShortUrl, getMyShortUrls, deleteShortUrl
│       │   └── user.api.ts           # loginUser, registerUser, logoutUser, getCurrentUser
│       ├── queries/
│       │   ├── auth.queries.ts       # Auth query options & mutations syncing Redux + cache
│       │   └── url.queries.ts        # URL list query & create/delete mutations
│       ├── utils/authGuards.ts       # sanitizeRedirectPath, ensureAuthSession, checkAuth, redirectIfAuthenticated
│       ├── routing/
│       │   ├── root.route.ts         # createRootRouteWithContext<RouterContext>()
│       │   ├── auth.route.ts         # /auth (guest-only guard + safe ?redirect validation)
│       │   ├── home.route.ts         # / (public + authenticated shortener)
│       │   ├── dashboard.route.ts    # /dashboard (checkAuth guard + loader preloading)
│       │   ├── fallbacks.tsx         # 404 NotFoundFallback & ErrorFallback
│       │   └── routeTree.ts          # Combined typed route tree
│       ├── pages/
│       │   ├── AuthPage.tsx
│       │   ├── DashboardPage.tsx
│       │   └── HomePage.tsx
│       └── components/
│           ├── FormField.tsx
│           ├── LoginForm.tsx
│           ├── Navbar.tsx            # Login vs Name + Dashboard (on /) + Logout
│           ├── RegisterForm.tsx
│           ├── ShortUrlResult.tsx
│           ├── UrlForm.tsx
│           ├── UrlShortener.tsx      # Shared shortener panel (conditional custom slug)
│           └── UsersUrls.tsx         # Paginated-ready URL list (Copy & Delete)
└── server/
    ├── .env.example
    ├── drizzle.config.ts
    ├── eslint.config.mjs
    ├── tsconfig.json                 # Strict NodeNext ESM -> dist/
    ├── src/
    │   ├── app.ts                    # Express app factory (testable without DB/port bind)
    │   ├── server.ts                 # DB connect check + HTTP listen + graceful shutdown
    │   ├── config/env.ts             # Zod env validation & cookie configuration
    │   ├── db/
    │   │   ├── index.ts              # pg.Pool, Drizzle client, checkDatabaseConnection, closeDatabase
    │   │   └── schema.ts             # users & short_urls tables + short_urls_user_created_idx
    │   ├── controllers/              # auth.controller.ts, shortUrl.controller.ts
    │   ├── middleware/               # auth, rateLimit, validate, error middlewares
    │   ├── routes/                   # auth.routes.ts, shortUrl.routes.ts, url.routes.ts
    │   ├── service/                  # auth.service.ts, shortUrl.service.ts
    │   ├── types/express.d.ts        # req.user augmentation (UUID id)
    │   ├── utils/                    # errors.ts (incl. PG error code helpers), helper.ts
    │   └── validators/               # auth.validator.ts, shortUrl.validator.ts
    └── tests/                        # app.test.ts, env.test.ts, password.test.ts, validators.test.ts
```

---

## 4. End-to-End System Workflows

### Flow A: Registration, Login & Persistent Session

```mermaid
sequenceDiagram
    actor User
    participant UI as "AuthPage / Navbar"
    participant Query as "TanStack Query"
    participant Redux as "Redux (authSlice)"
    participant API as "Express (/api/auth/*)"
    participant DB as "PostgreSQL (Neon)"

    User->>UI: Submit Register (name, email, password)
    UI->>API: POST /api/auth/register
    API->>DB: Insert into users (bcrypt cost 12, no cookie yet)
    API-->>UI: 201 Account Created
    UI->>UI: Switch to LoginForm with confirmation banner

    User->>UI: Submit Login (email, password)
    UI->>Query: useLoginMutation()
    Query->>API: POST /api/auth/login
    API->>DB: Select user by email, bcrypt.compare (dummy hash if missing)
    API-->>Query: 200 + Set-Cookie: accessToken (HttpOnly) + { user: { id, name, email } }
    Query->>Redux: dispatch(login(user))
    Query->>Query: setQueryData(["auth","me"], user)
    UI->>UI: router.invalidate() -> redirect to ?redirect or /

    Note over User,DB: On Page Refresh (F5)
    UI->>Query: rootRoute.beforeLoad -> ensureAuthSession()
    Query->>API: GET /api/auth/me (with HttpOnly cookie)
    API-->>Query: 200 { user } (or 401 -> logout)
    Query->>Redux: dispatch(login(user))
```

### Flow B: Route Protection & Ownership Authorization
- **Client Guard (`checkAuth` in `authGuards.ts`):** `dashboardRoute.beforeLoad` hydrates session via `ensureAuthSession` and redirects unauthenticated visitors to `/auth?redirect=/dashboard`.
- **Mid-tab Expiry Handling:** `dashboardRoute.loader` catches `ApiError(401)`, dispatches `logout()`, clears `authQueryKeys.me` and `urlQueryKeys.all`, and redirects to `/auth?redirect=/dashboard`.
- **Guest Guard (`redirectIfAuthenticated` in `auth.route.ts`):** Redirects already-signed-in users away from `/auth` to a sanitized relative `?redirect` path or `/`.
- **Backend Ownership Authorization (`DELETE /api/urls/:id`):** Validates `:id` as UUID (`400`), checks row existence (`404`), and confirms `record.userId === req.user.id` (`403 ForbiddenError` otherwise).

### Flow C: URL Shortening, Redirection & Click Tracking
1. `POST /api/create/` runs `createUrlRateLimiter`, `optionalAuthMiddleware`, and Zod validation (`http:`/`https:` only; `slug` rejected with `401` if anonymous).
2. `createShortUrl` retries random 7-char NanoID generation up to 5 times on unique constraint `23505`, and returns `409 ConflictError` immediately on duplicate custom slugs.
3. Authenticated users submitting on `/` are redirected to `/dashboard`; anonymous users or submissions on `/dashboard` show `ShortUrlResult` inline.
4. `GET /:id` performs an atomic SQL update (`clicks = clicks + 1`) and returns `302` to `fullUrl` (after defense-in-depth `http:`/`https:` check).

### Flow D: Logout Flow
1. User clicks **Logout** in `Navbar`.
2. `useLogoutMutation` calls `POST /api/auth/logout` → backend clears `accessToken` cookie with matching cookie attributes (`path: '/'`).
3. Mutation `onSuccess` dispatches `logout()`, clears `['auth', 'me']`, and removes all `['urls']` queries.

---

## 5. Database Schema & API Contract

### PostgreSQL Tables (`server/src/db/schema.ts`)
1. **`users`**
   - `id`: `uuid` PK (`defaultRandom()`)
   - `name`: `varchar(80)` `NOT NULL`
   - `email`: `varchar(255)` `NOT NULL UNIQUE`
   - `password_hash`: `text` `NOT NULL`
   - `created_at`, `updated_at`: `timestamptz` `NOT NULL DEFAULT NOW()`
2. **`short_urls`**
   - `id`: `uuid` PK (`defaultRandom()`)
   - `full_url`: `text` `NOT NULL`
   - `short_code`: `varchar(30)` `NOT NULL UNIQUE`
   - `clicks`: `integer` `NOT NULL DEFAULT 0`
   - `user_id`: `uuid` nullable FK → `users.id` (`ON DELETE CASCADE`)
   - `created_at`, `updated_at`: `timestamptz` `NOT NULL DEFAULT NOW()`
   - **Composite Index:** `short_urls_user_created_idx` on `(user_id, created_at DESC)` for fast paginated dashboard reads.

### Error Format & PG Error Mapping
All errors flow through `errorHandler` returning `{ "success": false, "error": "..." }`:
- `error.code` and `error.cause.code` are both checked (Drizzle wraps `pg` errors inside `DrizzleQueryError.cause`).
- `22P02` (invalid UUID syntax) → `400`
- `23505` (unique constraint violation) → `409`
- `429` returned automatically by `express-rate-limit` when auth/create limits are exceeded.

---

## 6. Deployment & Next-Phase Scalability Roadmap

### Current Deployment Ready Baseline (Completed)
- `trust proxy: 1` behind reverse proxies in production.
- `helmet()` security headers and `16kb` request body limits.
- Rate limiters on `/api/auth/{register,login}` (20 req/15m) and `POST /api/create/` (60 req/15m).
- `/api/health` (liveness) and `/api/ready` (DB `SELECT 1` readiness) probes.
- Graceful `SIGINT`/`SIGTERM` shutdown closing HTTP server and `pg.Pool` cleanly (10s forced-exit timeout).
- Configurable `COOKIE_SAME_SITE` (`lax` for same root domain, `none` for cross-domain HTTPS in prod).
- Pagination on `GET /api/urls?page=&limit=` (`default 50`, max `100`).
- `client/vercel.json` SPA rewrite for deep links (`/auth`, `/dashboard`).

### Next Phase: Horizontal Scaling with Redis

```mermaid
flowchart LR
    Client["Clients / Browsers"] --> CDN["CDN / Static Host (Vercel / Cloudflare Pages)"]
    Client --> LB["Load Balancer (TLS + trust proxy)"]
    LB --> S1["API Server 1 (Stateless)"]
    LB --> S2["API Server 2 (Stateless)"]
    LB --> S3["API Server N (Stateless)"]

    S1 --> Redis[("Redis (LFU Cache + Distributed Rate Limit + Click Buffer)")]
    S2 --> Redis
    S3 --> Redis

    S1 --> Neon[("PostgreSQL (Neon Pooled / Read Replicas)")]
    S2 --> Neon
    S3 --> Neon

    Worker["Click Flush Worker"] --> Redis
    Worker -->|"Batched SQL updates"| Neon
```

1. **Redis Cache-Aside:** Cache `url:<code>` with `allkeys-lfu`; cache 404 misses briefly (`EX 60`) to stop cache penetration; invalidate `DEL url:<code>` on delete.
2. **Buffered Click Analytics:** Replace direct per-redirect DB `UPDATE` with Redis `INCR clicks:<code>` and flush periodically via a dedicated worker.
3. **Distributed Rate Limiting:** Swap in-memory `express-rate-limit` store for a Redis-backed store when running multiple API instances.
4. **Observability:** Add structured JSON logging (`pino`), Sentry error reporting, and load tests (`k6` / `autocannon`).

---

## 7. Quick Local Verification Commands

```sh
# Backend checks (run inside PipURL/server)
npm run typecheck
npm run lint
npm run format:check
npm test
npm run build

# Frontend checks (run inside PipURL/client)
npm run typecheck
npm run lint
npm run format:check
npm run build
```
