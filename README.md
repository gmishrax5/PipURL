# PipURL

PipURL is a full-stack URL shortener with a **React + Vite + Tailwind CSS + TanStack Router** client under `client/` and a strict **TypeScript + Express 5 + Mongoose 9 + Zod** API under `server/`. Users can shorten HTTP/HTTPS links anonymously or log in to manage authenticated links and access the protected dashboard.

## Architecture

```mermaid
flowchart LR
    Browser[React + TanStack Router Client] -->|"POST /api/create/ (credentials: include)"| App[Express App]
    Browser -->|"POST /api/auth/* & GET /api/auth/me"| App
    App --> AuthRoutes["/api/auth routes"]
    App --> CreateRoutes["/api/create routes"]
    App -->|"GET /:id"| RedirectCtrl[shortUrl.controller]
    AuthRoutes --> Validate[Zod validateBody]
    Validate --> AuthCtrl[auth.controller]
    AuthCtrl --> AuthSvc[auth.service]
    CreateRoutes --> OptAuth[optionalAuthMiddleware]
    OptAuth --> Validate
    Validate --> ShortCtrl[shortUrl.controller]
    ShortCtrl --> ShortSvc[shortUrl.service]
    RedirectCtrl --> ShortSvc
    AuthSvc --> Models[(Mongoose Models / MongoDB)]
    ShortSvc --> Models
    App --> Err[Central errorHandler]
```

## Project Structure

```text
PipURL/
├── .gitignore
├── README.md
├── client/
│   ├── index.html
│   ├── package.json
│   ├── vite.config.js
│   └── src/
│       ├── main.jsx                  # TanStack Router setup (defaultPreload, fallbacks)
│       ├── RootLayout.jsx            # Shared flex layout (<Navbar /> + <Outlet />)
│       ├── api/
│       │   ├── apiClient.js          # Shared fetch wrapper with credentials & error handling
│       │   ├── shortUrlApi.js        # createShortUrl()
│       │   └── user.api.js           # loginUser, registerUser, logoutUser, cached getCurrentUser
│       ├── components/
│       │   ├── FormField.jsx         # Shared labeled input primitive
│       │   ├── LoginForm.jsx
│       │   ├── Navbar.jsx            # Dynamic Login / Dashboard / Logout navigation
│       │   ├── RegisterForm.jsx
│       │   ├── ShortUrlResult.jsx
│       │   └── UrlForm.jsx
│       ├── pages/
│       │   ├── AuthPage.jsx          # Switches between Login and Register
│       │   ├── DashboardPage.jsx     # Protected dashboard view
│       │   └── HomePage.jsx          # URL shortener form & clipboard copy
│       └── routing/
│           ├── auth.route.js         # /auth (guest redirect when already logged in)
│           ├── dashboard.js          # /dashboard (auth guard via beforeLoad)
│           ├── fallbacks.jsx         # 404 NotFoundFallback & ErrorFallback
│           ├── homepage.js           # /
│           ├── routeTree.js          # Combined route tree
│           └── routing.js            # rootRoute loading session user via /api/auth/me
└── server/
    ├── eslint.config.mjs
    ├── package.json
    ├── tsconfig.json
    ├── src/
    │   ├── app.ts                    # Express app factory (CORS, routes, 404, errorHandler)
    │   ├── server.ts                 # Database connection & HTTP server bootstrap
    │   ├── config/
    │   │   ├── db.ts                 # Mongoose connection helper
    │   │   └── env.ts                # Zod env validation & cookie configuration
    │   ├── controllers/
    │   │   ├── auth.controller.ts
    │   │   └── shortUrl.controller.ts
    │   ├── middleware/
    │   │   ├── auth.middleware.ts    # optionalAuthMiddleware & requireAuthMiddleware
    │   │   ├── error.middleware.ts   # Centralized error & 404 handlers
    │   │   └── validate.middleware.ts# Zod request body validation
    │   ├── models/
    │   │   ├── shortUrl.model.ts
    │   │   └── user.model.ts         # bcryptjs (cost 12), select: false, toJSON stripping
    │   ├── routes/
    │   │   ├── auth.routes.ts
    │   │   └── shortUrl.routes.ts
    │   ├── service/
    │   │   ├── auth.service.ts       # Register, login, timing-safe comparison, round upgrades
    │   │   └── shortUrl.service.ts   # Code generation, collision retries, click tracking
    │   ├── types/
    │   │   └── express.d.ts          # Express Request augmentation (req.user)
    │   ├── utils/
    │   │   ├── errors.ts             # Custom HTTP AppError subclasses
    │   │   └── helper.ts             # NanoID code generator & JWT helpers
    │   └── validators/
    │       ├── auth.validator.ts     # Email normalization & 72-byte bcrypt check
    │       └── shortUrl.validator.ts # HTTP/HTTPS URL & custom slug validation
    └── tests/
        ├── app.test.ts
        ├── env.test.ts
        ├── password.test.ts
        └── validators.test.ts
```

## Client Routes & Auth Flow

| Path | Page | Behavior |
| --- | --- | --- |
| `/` | `HomePage` | Public URL shortener form (`POST /api/create/`). Attaches `user` if signed in. |
| `/auth` | `AuthPage` | Login / Register toggle. Registering returns to Login with a confirmation notice; signing in stores an `HttpOnly` cookie and redirects to `?redirect` or `/`. Logged-in users are redirected away automatically. |
| `/dashboard` | `DashboardPage` | Protected by `beforeLoad`. Unauthenticated visitors are redirected to `/auth?redirect=/dashboard`. |

`Navbar` adapts dynamically using session context from `rootRoute`:
- Logged out: shows **Login**.
- Logged in on `/`: shows user's name, **Dashboard**, and **Logout**.
- Logged in on `/dashboard`: shows user's name and **Logout**.

## API Reference

| Method & Path | Auth | Body / Params | Response |
| --- | --- | --- | --- |
| `GET /api/health` | Public | — | `200 { "status": "ok" }` |
| `POST /api/auth/register` | Public | `{ name, email, password }` | `201 { "success": true, "message": "..." }` |
| `POST /api/auth/login` | Public | `{ email, password }` | `200 { "success": true, "message": "..." }` + sets `HttpOnly` `accessToken` cookie |
| `POST /api/auth/logout` | Public | — | `200 { "success": true, "message": "..." }` + clears `accessToken` cookie |
| `GET /api/auth/me` | Required | Cookie `accessToken` | `200 { "success": true, "user": { _id, name, email } }` or `401` |
| `POST /api/create/` | Optional | `{ url, slug? }` | `201 { "shortUrl": "http://localhost:8080/<code>" }` |
| `GET /:id` | Public | `:id` short code | `302` redirect to `full_url` (atomically increments `clicks`) or `404` |

## Setup & Running Locally

### Prerequisites
- **Node.js** `22+` and **npm**
- Running **MongoDB** instance

### 1. Configure Server Environment (`server/.env`)

```dotenv
MONGO_URI=mongodb://localhost:27017/PipURL
APP_URL=http://localhost:8080/
JWT_SECRET=your-secret-at-least-32-chars-in-production
# Optional:
# PORT=8080
# JWT_EXPIRES_IN=7d
# CLIENT_URL=http://localhost:5173,http://127.0.0.1:5173
```

> **Note:** When `NODE_ENV=production`, `JWT_SECRET` must be at least 32 characters. `APP_URL` must use `http://` or `https://`.

### 2. Start Backend (`server/`)

```sh
cd server
npm install
npm run dev
```

For production build & execution:

```sh
npm run build
npm start
```

### 3. Start Frontend (`client/`)

In a separate terminal:

```sh
cd client
npm install
npm run dev
```

Open `http://localhost:5173` in your browser (matching `http://localhost:8080` so `HttpOnly` auth cookies work properly). To point the client at a different API host, set `VITE_API_URL` in `client/.env`.

## Verification Scripts

### Server (`cd server`)
- `npm run typecheck` — Run `tsc --noEmit`
- `npm run lint` — Run ESLint (`typescript-eslint` strict rules)
- `npm run format:check` — Verify Prettier formatting
- `npm test` — Run unit and HTTP route tests (`tsx --test`)
- `npm run build` — Clean `dist/` and compile TypeScript to JavaScript

### Client (`cd client`)
- `npm run lint` — Run ESLint
- `npm run build` — Build production bundle with Vite
