# PipURL

PipURL is a full-stack, 100% **TypeScript** URL shortener with a **React 19 + Vite 8 + Tailwind CSS v4 + TanStack Router + TanStack Query + Redux Toolkit** client under `client/` and a strict **TypeScript + Express 5 + Drizzle ORM + PostgreSQL (Neon) + Zod** API under `server/`. Users can shorten HTTP/HTTPS links anonymously or sign in to create custom slugs, view click counts, and manage links in a protected dashboard.

## Architecture

```mermaid
flowchart LR
    Browser["React + TypeScript Client"] -->|"POST /api/create/ (credentials: include)"| App["Express 5 App (Helmet + Rate Limit + CORS)"]
    Browser -->|"POST /api/auth/* & GET /api/auth/me"| App
    Browser -->|"GET /api/urls & DELETE /api/urls/:id"| App
    App --> AuthRoutes["/api/auth routes"]
    App --> CreateRoutes["/api/create routes"]
    App --> UrlRoutes["/api/urls routes"]
    App -->|"GET /:id"| RedirectCtrl["shortUrl.controller"]
    AuthRoutes --> AuthLimit["authRateLimiter"] --> Validate["Zod validateBody"] --> AuthCtrl["auth.controller"] --> AuthSvc["auth.service"]
    CreateRoutes --> CreateLimit["createUrlRateLimiter"] --> OptAuth["optionalAuthMiddleware"] --> Validate --> ShortCtrl["shortUrl.controller"] --> ShortSvc["shortUrl.service"]
    UrlRoutes --> ReqAuth["requireAuthMiddleware"] --> ShortCtrl
    RedirectCtrl --> ShortSvc
    AuthSvc --> Drizzle[("Drizzle ORM / PostgreSQL (Neon)")]
    ShortSvc --> Drizzle
    App --> Err["Central errorHandler"]
```

## Project Structure

```text
PipURL/
├── .gitignore
├── README.md
├── PROJECT_ARCHITECTURE.md
├── client/
│   ├── .env.example
│   ├── .prettierrc
│   ├── eslint.config.mjs             # Native ESM ESLint config for TS/TSX
│   ├── index.html
│   ├── package.json
│   ├── tsconfig.json                 # Strict React + Vite bundler TypeScript config
│   ├── vercel.json                   # SPA rewrite rule for Vercel deployment
│   ├── vite.config.ts
│   └── src/
│       ├── main.tsx                  # Redux + TanStack Query + TanStack Router setup
│       ├── RootLayout.tsx            # Shared flex layout (<Navbar /> + <Outlet />)
│       ├── vite-env.d.ts
│       ├── types/index.ts            # Shared API, model (UUID id), and router context types
│       ├── store/
│       │   ├── authSlice.ts          # Global auth session state (user, isAuthenticated, initialized)
│       │   ├── hooks.ts              # Typed useAppDispatch & useAppSelector
│       │   └── store.ts              # configureStore (DevTools in dev only)
│       ├── api/
│       │   ├── apiClient.ts          # Typed fetch wrapper (credentials: include, ApiError)
│       │   ├── queryClient.ts        # Shared TanStack QueryClient
│       │   ├── shortUrlApi.ts        # createShortUrl, getMyShortUrls, deleteShortUrl
│       │   └── user.api.ts           # loginUser, registerUser, logoutUser, getCurrentUser
│       ├── queries/
│       │   ├── auth.queries.ts       # authQueryKeys, authMeQueryOptions, auth mutations
│       │   └── url.queries.ts        # urlQueryKeys, myUrlsQueryOptions, URL mutations
│       ├── utils/
│       │   └── authGuards.ts         # sanitizeRedirectPath, ensureAuthSession, checkAuth, redirectIfAuthenticated
│       ├── components/
│       │   ├── FormField.tsx         # Shared labeled input component
│       │   ├── LoginForm.tsx
│       │   ├── Navbar.tsx            # Dynamic Login / Dashboard / Logout navigation
│       │   ├── RegisterForm.tsx
│       │   ├── ShortUrlResult.tsx
│       │   ├── UrlForm.tsx           # Optional custom slug input (logged-in users only)
│       │   ├── UrlShortener.tsx      # Shared shortener panel
│       │   └── UsersUrls.tsx         # Authenticated user's URL list (Copy & Delete)
│       ├── pages/
│       │   ├── AuthPage.tsx          # Switches between Login and Register
│       │   ├── DashboardPage.tsx     # Protected dashboard view
│       │   └── HomePage.tsx          # Public/authenticated URL shortener
│       └── routing/
│           ├── root.route.ts         # Root route hydrating session via /api/auth/me
│           ├── auth.route.ts         # /auth (guest redirect + safe ?redirect validation)
│           ├── home.route.ts         # /
│           ├── dashboard.route.ts    # /dashboard (checkAuth guard + loader preloading)
│           ├── fallbacks.tsx         # 404 NotFoundFallback & ErrorFallback
│           └── routeTree.ts          # Combined typed route tree
└── server/
    ├── .env.example
    ├── drizzle.config.ts             # Drizzle Kit PostgreSQL configuration
    ├── eslint.config.mjs             # Native ESM ESLint config for TypeScript
    ├── package.json
    ├── tsconfig.json                 # Strict NodeNext ESM config -> dist/
    ├── src/
    │   ├── app.ts                    # Express app factory (trust proxy, helmet, CORS, probes, routes)
    │   ├── server.ts                 # DB readiness check, HTTP listen & graceful shutdown
    │   ├── config/
    │   │   └── env.ts                # Zod env validation & cookie configuration
    │   ├── db/
    │   │   ├── index.ts              # pg.Pool, Drizzle client, checkDatabaseConnection, closeDatabase
    │   │   └── schema.ts             # users & short_urls tables (UUID PKs + composite index)
    │   ├── controllers/
    │   │   ├── auth.controller.ts
    │   │   └── shortUrl.controller.ts
    │   ├── middleware/
    │   │   ├── auth.middleware.ts    # clearAuthCookie, optionalAuthMiddleware, requireAuthMiddleware
    │   │   ├── error.middleware.ts   # Centralized error & 404 handlers (incl. PG error codes)
    │   │   ├── rateLimit.middleware.ts # authRateLimiter & createUrlRateLimiter
    │   │   └── validate.middleware.ts  # Zod request body validation
    │   ├── routes/
    │   │   ├── auth.routes.ts
    │   │   ├── shortUrl.routes.ts
    │   │   └── url.routes.ts
    │   ├── service/
    │   │   ├── auth.service.ts       # Register, login, timing-safe dummy hash, legacy round upgrade
    │   │   └── shortUrl.service.ts   # Code generation, collision retries, paginated listing, ownership delete
    │   ├── types/
    │   │   └── express.d.ts          # Express Request augmentation (req.user with UUID id)
    │   ├── utils/
    │   │   ├── errors.ts             # Custom HTTP AppError subclasses & PG error helpers
    │   │   └── helper.ts             # NanoID code generator & JWT helpers
    │   └── validators/
    │       ├── auth.validator.ts     # Email normalization & 72-byte bcrypt check
    │       └── shortUrl.validator.ts # HTTP/HTTPS URL, slug, UUID param & pagination validation
    └── tests/
        ├── app.test.ts
        ├── env.test.ts
        ├── password.test.ts
        └── validators.test.ts
```

## Client Routes & Auth Flow

| Path | Page | Behavior |
| --- | --- | --- |
| `/` | `HomePage` | Public URL shortener (`POST /api/create/`). Signed-in users also see the custom slug field and redirect to `/dashboard` after shortening. |
| `/auth` | `AuthPage` | Login / Register toggle. Registering returns to Login with a notice; signing in stores an `HttpOnly` cookie and redirects to `?redirect` or `/`. Logged-in users are redirected away automatically. |
| `/dashboard` | `DashboardPage` | Protected by `beforeLoad` (`checkAuth`). Unauthenticated visitors redirect to `/auth?redirect=/dashboard`. Preloads the user's links via TanStack Query. |

`Navbar` adapts dynamically using Redux auth state:
- Logged out: shows **Login**.
- Logged in on `/`: shows user's name, **Dashboard**, and **Logout**.
- Logged in on `/dashboard`: shows user's name and **Logout**.

## API Reference

| Method & Path | Auth | Body / Query | Response |
| --- | --- | --- | --- |
| `GET /api/health` | Public | — | `200 { "status": "ok" }` (liveness probe) |
| `GET /api/ready` | Public | — | `200 { "status": "ready", "db": "connected" }` or `503` (DB readiness probe) |
| `POST /api/auth/register` | Public (rate-limited) | `{ name, email, password }` | `201 { "success": true, "message": "..." }` |
| `POST /api/auth/login` | Public (rate-limited) | `{ email, password }` | `200 { "success": true, "message": "...", "user": { id, name, email } }` + sets `HttpOnly` `accessToken` cookie |
| `POST /api/auth/logout` | Public | — | `200 { "success": true, "message": "..." }` + clears `accessToken` cookie |
| `GET /api/auth/me` | Required | Cookie `accessToken` | `200 { "success": true, "user": { id, name, email } }` or `401` |
| `POST /api/create/` | Optional (rate-limited) | `{ url, slug? }` | `201 { "shortUrl": "http://localhost:8080/<code>" }` (`slug` requires login) |
| `GET /api/urls` | Required | `?page=1&limit=50` | `200 { "success": true, "urls": [...], "pagination": { page, limit, total, totalPages } }` |
| `DELETE /api/urls/:id` | Required + Owner | `:id` UUID | `200 { "success": true, "message": "..." }` (`400`, `403`, or `404` on error) |
| `GET /:id` | Public | `:id` short code | `302` redirect to `full_url` (atomically increments `clicks`) or `404` |

## Setup & Running Locally

### Prerequisites
- **Node.js** `22+` and **npm**
- **PostgreSQL** database (e.g., [Neon](https://neon.tech))

### 1. Configure Server Environment (`server/.env`)

Copy `server/.env.example` to `server/.env` and fill in your values:

```dotenv
NODE_ENV=development
PORT=8080
DATABASE_URL=postgresql://USER:PASSWORD@HOST-pooler.region.aws.neon.tech/neondb?sslmode=require
# Optional direct connection string for drizzle-kit migrations:
# DIRECT_URL=postgresql://USER:PASSWORD@HOST.region.aws.neon.tech/neondb?sslmode=require
APP_URL=http://localhost:8080/
CLIENT_URL=http://localhost:5173,http://127.0.0.1:5173
JWT_SECRET=replace-with-a-strong-random-secret-at-least-32-chars
JWT_EXPIRES_IN=7d
COOKIE_SAME_SITE=lax
```

> **Note:** In `production`, `JWT_SECRET` must be at least 32 characters, `APP_URL` must use `http://` or `https://`, and `COOKIE_SAME_SITE=none` requires `NODE_ENV=production` over HTTPS.

### 2. Push Schema & Start Backend (`server/`)

```sh
cd server
npm install
npm run db:push
npm run dev
```

For production build & execution:

```sh
npm run build
npm start
```

Database scripts:
- `npm run db:push` — Push `src/db/schema.ts` directly to PostgreSQL
- `npm run db:generate` — Generate SQL migration files into `drizzle/`
- `npm run db:migrate` — Apply generated migrations
- `npm run db:studio` — Open Drizzle Studio

### 3. Configure & Start Frontend (`client/`)

Copy `client/.env.example` to `client/.env` if your API runs at a different URL, then start Vite:

```sh
cd client
npm install
npm run dev
```

Open `http://localhost:5173` in your browser (matching `CLIENT_URL` so `HttpOnly` auth cookies work properly).

## Deployment Checklist

- **Database (Neon PostgreSQL):** Use the pooled connection string for `DATABASE_URL` and optionally the unpooled host for `DIRECT_URL` when running migrations.
- **Backend (AWS EC2 / Docker Compose):** Deploy `PipURL/server` directly with PM2 + Nginx or run the multi-replica cluster (`Nginx least_conn LB -> server-1..4 -> Redis (volatile-lfu)`) via `docker compose --env-file ./server/.env up -d --build`. Ensure `NODE_ENV=production`, `DATABASE_URL`, `APP_URL`, `CLIENT_URL`, a 32+ char `JWT_SECRET`, and `COOKIE_SAME_SITE` are configured.
- **Frontend (Vercel):** Set root directory to `PipURL/client`, build command `npm run build`, output directory `dist`, and leave `VITE_API_URL` unset when using `vercel.json` same-origin `/api/*` rewrites to your EC2 backend. `vercel.json` also handles SPA route rewrites for `/auth` and `/dashboard`.

## Verification Scripts

### Server (`cd server`)
- `npm run typecheck` — Run `tsc --noEmit`
- `npm run lint` — Run ESLint (`typescript-eslint` strict rules)
- `npm run format:check` — Verify Prettier formatting
- `npm test` — Run unit and HTTP route tests (`tsx --test`)
- `npm run build` — Clean `dist/` and compile TypeScript to JavaScript

### Client (`cd client`)
- `npm run typecheck` — Run `tsc --noEmit`
- `npm run lint` — Run ESLint (`typescript-eslint` + React Hooks rules)
- `npm run format:check` — Verify Prettier formatting
- `npm run build` — Type-check and build production bundle with Vite
