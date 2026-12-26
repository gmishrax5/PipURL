<a id="top"></a>

<div align="center">

# ⚡ PipURL

### Fast, Sub-30ms URL Shortener with Custom Slugs, Live Analytics & Horizontal Scaling

*Built in **100% TypeScript** — edge-proxied HTTPS redirects, Redis LFU caching, batched PostgreSQL analytics, and a 4-replica Nginx load-balanced backend.*

![TypeScript](https://img.shields.io/badge/TypeScript-100%25-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![React](https://img.shields.io/badge/React-19-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)
![Express](https://img.shields.io/badge/Express-5-000000?style=for-the-badge&logo=express&logoColor=white)
![Redis](https://img.shields.io/badge/Redis-7_LFU-DC382D?style=for-the-badge&logo=redis&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Neon-4169E1?style=for-the-badge&logo=postgresql&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-Nginx_LB-2496ED?style=for-the-badge&logo=docker&logoColor=white)

**[Live App](https://pipurl.vercel.app)** &nbsp;•&nbsp; **[System Deep Dive](./system.md)** &nbsp;•&nbsp; **[gouravv.me](https://gouravv.me)**

</div>

---

<div align="center">

| ⚡ Warm Redirect (`p50`) | 🚀 Redirect Burst | 🌐 API Health Burst | 🧩 Backend Replicas | ⏱️ DB Click Flush |
| :---: | :---: | :---: | :---: | :---: |
| **27.9 ms** | **469.5 req/s** | **518.9 req/s** | **4** stateless | every **3 s** |

<br />

<img src="https://github.com/user-attachments/assets/749f116d-e924-46c0-96d3-ce08466d73bb" alt="PipURL App Preview" width="100%" />

</div>

---

## ✨ Why PipURL

- **🔗 Instant & Custom Short Links:** Shorten URLs anonymously on `/`, or sign in to claim vanity `pipurl/<slug>` handles.
- **📊 Live Analytics Dashboard:** Track total links, total clicks, top performing link, server-side search/sort, copy, and delete in `/dashboard`.
- **⚡ Sub-30ms Redirect Engine:** Shared **Redis (`volatile-lfu`)** serves cached redirects in `~28 ms` with zero DB round-trip, batching clicks to Neon every `3s` via atomic Lua scripts.
- **⚖️ Load-Balanced Cluster:** **Nginx (`least_conn`)** distributes traffic across **4 Node/Express replicas** with shared Redis caching and rate limits.
- **🛡️ Production Security:** `HttpOnly` JWT cookies, off-thread `bcryptjs` worker pool, Zod validation, `helmet`, strict CORS, and edge-proxied HTTPS short links.

---

## 🏗️ Architecture

```mermaid
flowchart LR
    Client(["React 19 + Vercel Edge Proxy"]) --> Nginx["Nginx LB (least_conn)"]
    Nginx --> Replicas["4× Express Replicas"]
    Replicas <--> Redis[("Redis 7 · LFU Cache · Clicks · Rate Limits")]
    Replicas <--> DB[("Neon PostgreSQL")]

    classDef edge fill:#7c3aed,stroke:#5b21b6,color:#fff
    classDef proxy fill:#047857,stroke:#065f46,color:#fff
    classDef app fill:#1d4ed8,stroke:#1e40af,color:#fff
    classDef cache fill:#b91c1c,stroke:#991b1b,color:#fff
    classDef db fill:#0e7490,stroke:#155e75,color:#fff

    class Client edge
    class Nginx proxy
    class Replicas app
    class Redis cache
    class DB db
```

> [!TIP]
> **Want the complete from-scratch walkthrough?** Read **[system.md](./system.md)** for every layer in full detail — Vercel rewrite ordering, Redux/TanStack state & route guards, Docker Compose + Nginx config, Redis Lua batching, SQL CTEs, benchmarks, and the EC2 runbook.

---

## 🧰 Tech Stack

| Layer | Stack |
| --- | --- |
| **Frontend** | React 19, TypeScript, Vite 8, Tailwind CSS v4, TanStack Router, TanStack Query, Redux Toolkit |
| **Backend** | Node.js 22, TypeScript 6, Express 5, Drizzle ORM, Zod v4, `bcryptjs` (`worker_threads`), `jsonwebtoken` |
| **Scaling & Infra** | Nginx (`least_conn`), Redis 7 (`ioredis`, `rate-limit-redis`), Neon PostgreSQL, Docker Compose, Vercel, AWS EC2 |

---

## 🚀 Quick Start

**Prerequisites:** Node.js `22+`, npm, PostgreSQL (e.g. [Neon](https://neon.tech)), and Docker *(optional, for multi-replica cluster mode)*.

### 1. Configure Environment (`server/.env`)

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

- **Option A — Full Scaled Cluster (Nginx LB + Redis + 4 Replicas on `:8080`):**
  ```sh
  cd server && npm install && npm run db:push && cd ..
  docker compose --env-file ./server/.env up -d --build
  ```
- **Option B — Single-Node Local Dev (in-memory LRU fallback):**
  ```sh
  cd server && npm install && npm run db:push && npm run dev
  ```

### 3. Run Frontend

```sh
cd client && npm install && npm run dev
```

Open **`http://localhost:5173`**.

---

## 🔌 Core API Routes

| Route | Auth | Purpose |
| --- | :---: | --- |
| `GET /api/health` · `GET /api/ready` | Public | Liveness & PostgreSQL/Redis readiness probes |
| `POST /api/auth/register` · `/login` · `/logout` | Public | Account signup, `HttpOnly` cookie login & logout |
| `GET /api/auth/me` | Required | Current authenticated user (`401` if guest) |
| `POST /api/create/` | Optional | Shorten URL (custom `slug` requires login) |
| `GET /api/urls` · `DELETE /api/urls/:id` | Required | Paginated links (`page`, `limit`, `sort`, `q`) & ownership delete |
| `GET /:id` | Public | `302` redirect + buffered click increment |

---

## ✅ Verification

```sh
# Run inside server/ and client/
npm run typecheck && npm run lint && npm run format:check && npm run build
```

---

<div align="center">

Crafted by **[gouravv.me](https://gouravv.me)** · Open source on **[GitHub](https://github.com/gmishrax5/PipURL)**

<a href="#top">↑ Back to top</a>

</div>
