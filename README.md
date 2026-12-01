# CampusReddit — Member 2

Full-stack community management module for the Fall 2026 Web Development project. Covers requirements 3, 4, 6 and 14. This is an independent development/demo package, not the entire team's Reddit clone.

## Start here (Windows / VS Code)

1. Extract the ZIP. Open the `CampusReddit_Member2` folder in VS Code. Install Node.js 20+ (22 LTS is suitable) if needed.
2. In a PowerShell terminal, start the backend:

```powershell
cd backend
Copy-Item .env.example .env
npm.cmd install
npm.cmd run dev
```

3. Open a second terminal at the project root and start the frontend:

```powershell
cd frontend
npm.cmd install
npm.cmd run dev
```

4. Open http://localhost:5173. Swagger: http://localhost:5000/api-docs. Health: http://localhost:5000/api/health.

The default demo uses an in-memory database. No MongoDB account or API key is needed. Restart the backend to reset all demo changes. Two account options are provided in the top bar. They are simulated users, NOT registration/login functionality. Do not expose this demo server to the public internet.

## Use a real database (recommended for the final demonstration)

Install and start MongoDB Community Server, or use a MongoDB Atlas cluster. In `backend/.env`, change `DATA_MODE=memory` to `DATA_MODE=mongo`. Set `MONGODB_URI` to a working connection string (the example points to local MongoDB). Keep `DEMO_MODE=true` only for an isolated local demo. Restart the backend. A fresh dedicated database is seeded with two communities and example posts/comments; subsequent restarts preserve changes. To reset, use a new dedicated demo database. Never seed the team's production database or share connection credentials.

## Test

```powershell
cd backend
npm.cmd test
```

Node's built-in test runner verifies the same service logic used by the backend against the memory repository. It requires no npm dependencies. 14 tests passed during preparation; see `docs/test-results.txt`. With a freshly started local demo backend, run `node test-http.mjs` in a separate terminal inside `backend` for HTTP smoke checks. Restart the memory server after the smoke test to restore fixtures.

## Study and integration

Open `docs/STUDY_GUIDE.html` in your browser. The Markdown source is `docs/STUDY_GUIDE.md`. `docs/schema.svg` is the module's database diagram. `docs/openapi.json` is the Swagger definition. Read `docs/INTEGRATION.md` with the team before merging.

## Verification limits

The 14 dependency-free tests and JavaScript/JSX parse checks passed in the preparation environment. npm registry access was unavailable, so Express HTTP startup, Vite build, browser interaction and MongoDB execution were not verified here. Run the commands above and the HTTP smoke test on your laptop. The package is not a public deployment and is not the final team deliverable. No real login, creating posts, voting or writing comments is implemented by this member.
