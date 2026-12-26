# PipURL

**A fast, minimal URL shortener built in 100% TypeScript — sub-30ms cached redirects, custom slugs, real-time click analytics, and a horizontally scaled backend.**

[Live App](https://pipurl.vercel.app) · [System Deep Dive](./system.md) · [Built by gouravv.me](https://gouravv.me)

---

## Highlights

- **Instant & Vanity Links:** Shorten URLs anonymously on `/`, or sign in to claim custom `pipurl/<slug>` handles.
- **Click Analytics Workspace:** Search, sort, copy, delete, and track real-time link performance on `/dashboard`.
- **Sub-30ms Redirect Engine:** Shared **Redis (`volatile-lfu`)** cache serves hot links with batched 3-second atomic click flushes to PostgreSQL.
- **Horizontally Scaled Architecture:** **Nginx (`least_conn`)** load balances across **4 stateless Node/Express replicas** with shared Redis rate limiting.
- **Production Security:** `HttpOnly` JWT cookies, off-thread `bcryptjs` worker pool, Zod validation, `helmet`, strict CORS, and edge-proxied HTTPS redirects.

---

## Architecture

```mermaid
flowchart LR
    Client["React 19 + Vercel Edge Proxy"] --> Nginx["Nginx Load Balancer (least_conn)"]
    Nginx --> Replicas["4× Express API Replicas"]
    Replicas <--> Redis[("Redis 7 (LFU Cache · Clicks · Rate Limits)")]
    Replicas <--> DB[("Neon PostgreSQL")]
```

### Observed Production Benchmarks
- **Cached Redirect Latency:** `27.9 ms` (`p50`, sequential) · **`469.5 req/s`** concurrent burst (`36.6 ms` `p50`)
- **API Health Burst:** **`518.9 req/s`** across 4 replicas (`server-1`..`server-4`)
- **DB Efficiency:** Cold DB ping is `94.5 ms` (`p50`) — Redis handles hot redirects with zero DB round-trip and batches clicks into PostgreSQL every `3s`

> **Want the full from-scratch walkthrough?** Read **[system.md](./system.md)** for an in-depth breakdown of every layer — Vercel proxy rules, React state & guards, Nginx `least_conn` + Docker Compose, Redis Lua click batching, SQL schema/CTEs, and the EC2 operations runbook.

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite 8, Tailwind CSS v4, TanStack Router, TanStack Query, Redux Toolkit
- **Backend:** Node.js 22, TypeScript 6, Express 5, Drizzle ORM, Zod v4, `bcryptjs` (`worker_threads`), `jsonwebtoken`
- **Infra & Storage:** Nginx, Redis 7 (`ioredis`, `rate-limit-redis`), Neon PostgreSQL, Vercel, AWS EC2

---

## Quick Start

### Prerequisites
Node.js `22+`, npm, PostgreSQL (e.g. [Neon](https://neon.tech)), and Docker *(optional, for cluster mode)*.

### 1. Environment (`server/.env`)
Copy `server/.env.example` to `server/.env`:

```dotenv
NODE_ENV=development
PORT=8080
DATABASE_URL=postgresql://USER:PASSWORD@HOST-pooler.region.aws.neon.tech/neondb?sslmode=require
APP_URL=http://localhost:8080/
CLIENT_URL=http://localhost:5173,http://127.0.0.1:5173
JWT_SECRET=replace-with-a-strong-random-secret-at-least-32-chars
JWT_EXPIRES_IN=7d
COOKIE_SAME_SITE=lax
```

### 2. Run Backend

**Docker Cluster (Nginx LB + Redis + 4 Replicas on `:8080`):**
```sh
cd server && npm install && npm run db:push && cd ..
docker compose --env-file ./server/.env up -d --build
```

**Or Single-Node Dev (in-memory LRU fallback):**
```sh
cd server && npm install && npm run db:push && npm run dev
```

### 3. Run Frontend
```sh
cd client && npm install && npm run dev
```

Open `http://localhost:5173`.

---

## Core API Routes

| Route | Auth | Description |
| --- | --- | --- |
| `GET /api/health` · `GET /api/ready` | Public | Liveness & DB/Redis readiness probes |
| `POST /api/auth/register` · `/login` · `/logout` | Public | Account signup, cookie login & sign-out |
| `GET /api/auth/me` | Required | Current session user |
| `POST /api/create/` | Optional | Shorten URL (custom `slug` requires login) |
| `GET /api/urls` · `DELETE /api/urls/:id` | Required | Paginated links (`page`, `limit`, `sort`, `q`) & delete |
| `GET /:id` | Public | `302` redirect + buffered click increment |

---

## Checks

```sh
# server/ & client/
npm run typecheck && npm run lint && npm run format:check && npm run build
```

---

Crafted by **[gouravv.me](https://gouravv.me)** · Open source on [GitHub](https://github.com/gmishrax5/PipURL)
