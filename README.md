# CampusReddit — Integrated Team Repository (Members 1–4)

Full-stack CampusReddit platform built with **React + Vite** (`client/`) and **Express + Mongoose + Socket.IO** (`server/`).

## Implemented Modules

- **Member 1 (Accounts, Profiles & Search):** Registration/login with bcrypt hashing & JWT authentication, profile view/edit with ownership checks, protected routes, and paginated user/community search.
- **Member 2 (Communities & Moderation):** Create/list/detail communities, join/leave memberships (`unique (userId, communityId)`), community feeds (`New`/`Top` sorting & pagination), and creator-only soft-delete moderation (`removedAt`/`removedBy`).
- **Member 3 (Posts, Global Feed & AI Summarization):**
  - Global homepage feed (`GET /api/posts?sort=new|top&page=1&joined=true`) shared with community feeds and returning live `commentCount`.
  - Create (`POST /api/posts`), view (`GET /api/posts/:id`), edit (`PATCH /api/posts/:id`), and delete (`DELETE /api/posts/:id` with vote & comment cleanup) posts with author ownership checks.
  - Reusable `PostCard`, dedicated `PostDetailPage` (`/posts/:id`), and server-side **Summarize Post** AI endpoint (`POST /api/posts/:id/summarize`) supporting **Gemini** and **OpenAI** without exposing API keys.
- **Member 4 (Voting, Discussions & Private Chat Bonus):**
  - Concurrency-safe voting (`PUT /api/posts/:id/vote`) with MongoDB replica-set transactions, unique `(userId, postId)` compound index, delta updates (`+1`/`-1`/`0`), and jittered conflict retries.
  - Nested comment threads (`GET/POST /api/posts/:id/comments`, `PATCH/DELETE /api/comments/:id`) with `O(N)` tree building, cross-post parent validation, `403` ownership checks, BFS cascade deletion, and `[removed by moderator]` placeholder preservation.
  - Real-time 1-on-1 Private Chat (`GET/POST /api/conversations`, `GET/POST /api/conversations/:id/messages`) powered by authenticated Socket.IO events (`message:new`, `typing:start`/`stop`).

## Running Locally

1. Copy `server/.env.example` to `server/.env` and configure:
   - `MONGO_URI` — MongoDB replica-set URI (or local MongoDB for development)
   - `JWT_SECRET` — private JWT signing key
   - Optional AI summarization keys (server-side only):
     - `AI_PROVIDER=gemini` with `GEMINI_API_KEY=...` (default model `gemini-3.5-flash-lite`)
     - or `AI_PROVIDER=openai` with `OPENAI_API_KEY=...` (default model `gpt-4o-mini`)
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
   - **OpenAPI JSON:** `http://localhost:5000/openapi.json`
   - **Health Check:** `http://localhost:5000/api/health`

## Documentation & Deliverables

- **Database Schema Diagram:** [docs/schema.svg](docs/schema.svg) (all 8 collections)
- **OpenAPI Spec:** [docs/openapi.json](docs/openapi.json) (synced with `server/docs/swaggerSpec.js`)
- **Team Contributions:** [docs/CONTRIBUTIONS.md](docs/CONTRIBUTIONS.md)
- **Test Results:** [docs/test-results.txt](docs/test-results.txt)

## Automated Tests

```powershell
cd server
npm test
```

Runs 7 Vitest + Supertest integration suites (`accountsSearch`, `community`, `post`, `vote`, `comment`, `chat`, and cross-member `integration`) against a real in-memory WiredTiger MongoDB replica set (`mongodb-memory-server`).

## Frontend Build

```powershell
cd client
npm run build
```
