# CampusReddit — Integrated Team Repository (Members 2 & 4)

Full-stack CampusReddit platform built with **React + Vite** (`client/`) and **Express + Mongoose + Socket.IO** (`server/`).

## Implemented Modules

- **Member 2 (Communities & Moderation):** Create/list/detail communities, join/leave memberships (`unique (userId, communityId)`), community feeds (`New`/`Top` sorting & pagination), and creator-only soft-delete moderation (`removedAt`/`removedBy`).
- **Member 4 (Voting, Discussions & Private Chat Bonus):**
  - Concurrency-safe voting (`PUT /api/posts/:id/vote`) with MongoDB replica-set transactions, unique `(userId, postId)` compound index, delta updates (`+1`/`-1`/`0`), and jittered conflict retries.
  - Nested comment threads (`GET/POST /api/posts/:id/comments`, `PATCH/DELETE /api/comments/:id`) with `O(N)` tree building, cross-post parent validation, `403` ownership checks, BFS cascade deletion, and `[removed by moderator]` placeholder preservation.
  - Real-time 1-on-1 Private Chat (`GET/POST /api/conversations`, `GET/POST /api/conversations/:id/messages`) powered by authenticated Socket.IO events (`message:new`, `typing:start`/`stop`).

## Running Locally

1. Copy `server/.env.example` to `server/.env` and set your MongoDB Atlas replica-set `MONGODB_URI`.
2. Start the backend (`http://localhost:5000`):
   ```powershell
   cd server
   npm install
   npm run dev
   ```
3. Start the frontend (`http://localhost:5173`):
   ```powershell
   cd client
   npm install
   npm run dev
   ```
4. Open:
   - **App:** `http://localhost:5173`
   - **Swagger UI:** `http://localhost:5000/api-docs`
   - **Health Check:** `http://localhost:5000/api/health`

## Automated Tests

```powershell
cd server
npm test
```

Runs 5 Vitest + Supertest integration suites (`community`, `vote`, `comment`, `chat`, and cross-member `integration`) against a real in-memory WiredTiger MongoDB replica set (`mongodb-memory-server`).
