# Member 2 · Full-stack study guide

CampusReddit | Communities, memberships and moderation

## 1. Your scope

The assignment requires creating a community (#3), joining/leaving (#4), viewing community posts (#6) and creator-only moderation (#14). Community sorting and pagination are shared with Member 3 (#12). The UI should resemble Reddit. This starter implements both sides of these features. It includes sample accounts, posts and comments to let you practice without waiting for the other three members. Demo authentication, sample post cards and comment previews are not a replacement for their modules.

Real-life example: a student creates `r/WebDevelopment`, classmates join and view discussions, and the creator removes spam. An ordinary member must not be able to moderate even if they manually call the API.

## 2. Start the project

Read the root README. Use two VS Code terminals. Backend: `cd backend`, `Copy-Item .env.example .env`, `npm.cmd install`, `npm.cmd run dev`. Frontend: `cd frontend`, `npm.cmd install`, `npm.cmd run dev`. Open `http://localhost:5173`. Swagger: `http://localhost:5000/api-docs`. Start in memory mode, then switch to a dedicated MongoDB database to demonstrate persistence. `npm.cmd` avoids PowerShell script policy errors. The backend must stay running while you use the frontend.

## 3. Understand the database first

![Member 2 schema](schema.svg)

| Collection | Key fields | Meaning |
|---|---|---|
| Communities | `_id`, `name`, `slug`, `description`, `creatorId`, timestamps | One record per community. creatorId identifies its moderator. |
| Memberships | `_id`, `communityId`, `userId`, timestamps | One record for a user's membership in a community. |
| Users (Member 1) | `_id`, username, etc. | User account identity. |
| Posts (Member 3) | `_id`, `communityId`, `authorId`, title, content, score, `removedAt`, `removedBy` | Posts linked to a community. |
| Comments (Member 4) | `_id`, `postId`, `authorId`, `parentCommentId`, content, `removedAt`, `removedBy` | Comments linked to a post; optional parent links a reply. |

One user can join many communities and one community can have many users (many-to-many). A Membership is the linking record. A community has one creator and many posts (one-to-many). One post has many comments. `parentCommentId` allows a comment to reference another comment. MongoDB stores documents; an ObjectId identifies one document. A `ref` describes a relationship but does not automatically enforce foreign keys. Our service explicitly checks community existence and scope.

The most important index is:

```js
schema.index({ userId: 1, communityId: 1 }, { unique: true });
```

This unique compound index means the pair of values cannot appear twice. A user can join different communities and different users can join one community; only a duplicate pair is forbidden. `slug` is the lowercased community name and is separately unique. This prevents `WebDevelopment` and `webdevelopment` from becoming two different communities.

## 4. Backend architecture and every file

| File | What it does |
|---|---|
| `backend/package.json` | Dependencies and npm scripts: start, dev, test. Express serves HTTP, mongoose talks to MongoDB, jsonwebtoken validates JWTs, cors allows frontend requests, dotenv loads environment variables, swagger-ui-express displays API docs. |
| `backend/.env.example` | Example settings. Copy to `.env`. Choose memory or mongo mode, demo mode, port, secret and URI. Never commit real `.env` credentials. |
| `backend/src/server.js` | Entry point. Reads configuration, connects Mongo if selected, constructs repository and service, creates Express app, enables JSON and CORS, mounts routes and Swagger, handles errors, listens on port 5000. |
| `models/Community.js` | Mongoose community schema, validation and unique slug. |
| `models/Membership.js` | Membership schema with unique compound index. |
| `models/DemoContent.js` | Standalone Post and Comment schemas. Replace with Member 3/4 models during integration. |
| `repositories/fixtures.js` | Fixed demo user IDs, communities, posts and comments; test data only. |
| `repositories/memory.js` | Stores demo records in arrays. Same operations as Mongo repository. All changes disappear on restart. |
| `repositories/mongo.js` | Actual MongoDB queries, indexes, upserts, count, pagination and soft deletion. |
| `services/communityService.js` | Your main business logic: validates data, checks existence and role, calculates returned membership state, checks moderation scope. |
| `middleware/auth.js` | Reads Authorization header, verifies JWT signature/expiration and puts validated ID into `req.user.id`. Real account authentication belongs to Member 1. |
| `routes/communities.js` | Maps URLs and HTTP methods to service functions; returns JSON and appropriate HTTP codes. The route handlers serve as thin controllers. |
| `backend/test/community.test.js` | 14 independent service tests using the memory repository. |
| `backend/test-http.mjs` | Optional smoke test using real HTTP against a fresh local demo server. |

Read the backend in this order: schemas → `communityService.js` → `mongo.js` → `auth.js` → `communities.js` → `server.js`. `async` functions return promises. `await` waits for a database operation's result without blocking the event loop. `try/catch` handles errors. The repository separates database details from business logic: the service can run against arrays or MongoDB without rewriting authorization.

## 5. Create community (requirement 3)

Frontend: `CreateCommunity.jsx` controls form inputs using `useState`. The user enters name and description and submits; `e.preventDefault()` prevents a full page reload. `App.jsx` calls `api.create()`. `api.js` uses fetch with POST, JSON body and a Bearer token.

Backend: `router.post('/', required, ...)` runs authentication then `service.create(req.body, req.user.id)`. The service validates name and description, lowercases the slug, assigns creatorId from the authenticated user, creates the record, joins the creator, then returns `201 Created` with community information. It never trusts a client-supplied creator ID. Duplicate MongoDB error code 11000 is mapped to HTTP 409 Conflict.

```json
{"name":"StudyGroups","description":"A place to study together."}
```

`view()` returns `memberCount`, `isMember` and `isModerator` along with the community. These are calculated rather than stored as independent counters/roles that can become inconsistent. React updates its state and selects the new community.

## 6. Join and leave (requirement 4)

`PUT /api/communities/:id/membership` requests the desired state: joined. It identifies the user from the JWT and the community from the URL. `service.join()` checks existence; `repo.join()` uses a Mongo upsert:

```js
await Membership.updateOne(
  { communityId: cid, userId: uid },
  { $setOnInsert: { communityId: cid, userId: uid } },
  { upsert: true }
);
```

If the record already exists, the operation makes no change. If it doesn't exist, it creates it. The unique index prevents duplicate pairs even with concurrent requests; duplicate-key races are treated as already joined. The backend recounts members and returns updated state. React displays Leave and adds the community to the sidebar. This is idempotence: repeating a request has the same intended effect as doing it once.

`DELETE /api/communities/:id/membership` calls `deleteOne` with **both** IDs. It removes only the current user's membership, never the community itself. If no record exists, the user is already not a member. Moderator status is independent of membership; the creator remains moderator after leaving (our chosen policy).

## 7. View community posts (requirement 6)

`GET /api/communities/:id/posts?sort=new&page=1&limit=5`. Backend checks the community exists and query values are allowed, then retrieves posts with `{communityId: cid, removedAt: null}`. The query filters out other communities and moderated posts.

- New: `.sort({createdAt:-1,_id:-1})`.
- Top: `.sort({score:-1,createdAt:-1,_id:-1})`.
- Pagination: `.skip((page-1)*limit).limit(limit)`.

For page 2 and limit 5, skip the first 5 records, then return up to 5. Total pages is `Math.ceil(total / limit)`. `_id` is the final tie-breaker for deterministic ordering among equal values. Offset pagination may shift if new content arrives; acceptable for this starter. The UI resets to page 1 when sorting changes, and fetches again when community, sort, page or moderation revision changes. Member 3 will provide the real posts and shared feed logic.

## 8. Moderation (requirement 14 — most important discussion topic)

Authentication answers **who are you?** Authorization answers **are you allowed to do this?** A JWT is verified, not just decoded. Backend reads creatorId from the stored community and compares it with the authenticated ID. Use `String()` for comparison because Mongo ObjectIds are objects.

```js
if (String(c.creatorId) !== String(uid)) {
  throw new HttpError(403, 'Only the community creator can moderate this community');
}
```

A frontend button is not security. Someone could send a DELETE request manually through Swagger. Backend permission checks are essential. The endpoint is `DELETE /api/communities/:id/moderation/:type/:itemId` where type is `post` or `comment`.

For a post: the database update matches `_id`, `communityId` and `removedAt:null`. If the post belongs to another community, the match fails and returns 404. For a comment: look up the comment, find its parent post, confirm that post belongs to the selected community, then remove the comment by ID and post ID. Normal users receive 403 even if they are members. Missing/removed/cross-community items return 404. Invalid type or malformed ID returns 400.

We use **soft deletion**, setting `removedAt` and `removedBy`. Removed posts no longer appear in the feed. Removed comments become `[removed by moderator]` placeholders and their replies remain connected. All other team endpoints must enforce the same visibility rule. This avoids broken reply chains and dangling references; physical deletion is an alternative only if related data is cleaned up consistently.

## 9. Frontend architecture and every file

| File | Role |
|---|---|
| `frontend/package.json` | React, React DOM and Vite; scripts dev/build/preview. |
| `frontend/.env.example` | Optional API base URL. Default `http://localhost:5000/api`. |
| `frontend/index.html` | HTML shell with root element. |
| `frontend/src/main.jsx` | React entry point. Mounts App into root and loads CSS. |
| `frontend/src/App.jsx` | Main UI and shared state, selects communities, demo account switching, creates community, updates memberships, refreshes after moderation. |
| `frontend/src/api.js` | Fetch helper: sends HTTP method, JSON and token, checks `res.ok`, converts response to JSON and throws errors for failed requests. |
| `frontend/src/components/Sidebar.jsx` | Shows joined communities and explore list, create button. Uses `.filter(c => c.isMember)` and `.map()` to display rows. |
| `frontend/src/components/CreateCommunity.jsx` | Controlled name/description form, validation and loading/error states. |
| `frontend/src/components/CommunityPage.jsx` | Community banner, Join/Leave, sorted paginated post list and moderator actions; nested Comments preview component. |
| `frontend/src/styles.css` | Layout, colors, cards, buttons, responsive widths, focus and error states. |
| `.gitignore` | Excludes node_modules, private env files and dist. |
| `docs/openapi.json` | API specification (Swagger). |
| `docs/schema.svg` | Database schema diagram. |
| `docs/INTEGRATION.md` | Exact team integration contracts and known limitations. |

React essentials: a component is a function returning JSX; props are information/functions passed from parent to child; state changes trigger re-render. `useState` stores selected community, account, forms, list and flags. `useEffect` fetches external data when its dependencies change. AbortController cancels stale feed/list/comment requests. `key` identifies list rows and resets community page state when selected account/community changes. `{condition && <button>…</button>}` conditionally displays controls. `onClick`, `onChange`, `onSubmit` handle events. `setRevision(r => r+1)` triggers a refetch after moderation. These are the key React concepts to explain.

## 10. APIs to memorize and test

| Method + URL | Purpose | Auth |
|---|---|---|
| GET `/api/communities` | List public communities + membership flags | Optional |
| POST `/api/communities` | Create | Required |
| GET `/api/communities/:id` | View details | Optional |
| PUT `/api/communities/:id/membership` | Join | Required |
| DELETE `/api/communities/:id/membership` | Leave | Required |
| GET `/api/communities/:id/posts` | Community posts, sort and page | Optional |
| DELETE `/api/communities/:id/moderation/:type/:itemId` | Creator-only remove | Required |

Status codes: 200 OK, 201 Created, 400 Bad Request, 401 Unauthorized (no/invalid authentication), 403 Forbidden (authenticated but not allowed), 404 Not Found, 409 Conflict, 500 Internal Server Error. Swagger displays the request structure, URL parameters, Bearer authorization and possible responses; it does not implement the logic.

### Swagger walkthrough

1. Open `/api-docs`. Expand `POST /api/demo/login`, select Try it out, send `{"userId":"000000000000000000000001"}`. Copy returned token. In Authorize, paste just the token and confirm. This is the demo owner.
2. GET `/api/communities`. Copy the WebDevelopment ID `100000000000000000000001`. GET its posts and note the example spam post ID `200000000000000000000002`.
3. Use POST `/api/communities` with a new name/description. Expect 201, `isMember:true`, `isModerator:true`. Try the same name: 409.
4. Login again using student ID `000000000000000000000002`, replace the token in Authorize. Join WebDevelopment using PUT membership; repeat, count stays the same. DELETE membership leaves.
5. With student token, DELETE moderation for the spam post: expect 403. Replace token with owner token: 200. GET posts again: spam is absent. Use a fresh demo backend if the post has already been removed.
6. To test comment removal, use comment ID `300000000000000000000001`, type `comment`, same WebDevelopment ID and owner token. The demo comment read endpoint for post `200000000000000000000001` returns a placeholder and preserves the reply.

## 11. Live demonstration checklist

| Action | Expected result |
|---|---|
| Guest opens site | Can browse; cannot create/join/moderate. |
| Student account creates StudyGroups | New community appears; creator is moderator and member. |
| Student joins WebDevelopment | Join changes to Leave; membership count increases once. |
| Repeat join in Swagger | No duplicate membership. |
| Leave | Count decreases and community disappears from joined section. |
| Select WebDevelopment, change New/Top | Only its active posts; correct ordering. |
| Student attempts moderation via Swagger | 403, even if they joined. |
| Owner removes spam post | Removed from feed. |
| Owner removes a parent comment | Placeholder remains; nested reply still appears. |
| Owner tries CampusLife post through WebDevelopment route | 404; another community cannot be moderated. |
| Stop/restart Mongo mode | Data persists (unlike memory mode). |

The 14 service tests were executed successfully. HTTP smoke checks and browser/Mongo verification still need local execution; see README. For the final project use real team authentication, real posts/comments, a shared database and integrated UI. No separate real-world deployment was created.

## 12. Discussion questions with answers

**Q1. What is your role?** I implemented community creation, joining/leaving, community post viewing and creator moderation from React UI through Express APIs to MongoDB.

**Q2. Why two collections?** Communities represent groups; memberships represent the many-to-many relationship between users and groups. It allows unique membership pairs and efficient queries.

**Q3. How do you prevent duplicate communities?** Lowercase the name to slug, then enforce a unique index; map duplicate-key errors to 409.

**Q4. What happens on Join?** Frontend PUT → auth middleware → validate community → upsert membership → count members → return JSON → update React state.

**Q5. Why PUT for joining?** It sets a desired membership state. Repeating it does not create extra memberships. DELETE removes that state.

**Q6. How do you prevent simultaneous duplicate joins?** Compound unique index in MongoDB, plus upsert and handling duplicate-key error. Service tests exercise repeated joins; Mongo concurrency needs live testing.

**Q7. What if someone changes userId in the body?** We ignore body userId for ownership. The server gets user identity from the verified JWT.

**Q8. Why is hiding the Remove button not enough?** Attackers can bypass UI and call APIs. The backend checks creatorId against authenticated user ID every time.

**Q9. Can moderators remove posts from another community?** No. The update is scoped to the selected community, and comments are checked through their parent post.

**Q10. Why not store isModerator in Memberships?** The brief identifies the creator as moderator. Compare creatorId directly; it remains one authoritative value.

**Q11. Why 401 vs 403?** 401 is missing or invalid authentication; 403 is a recognized user lacking permissions.

**Q12. Why soft delete?** Preserve data relationships and nested replies while preventing removed content from appearing in public endpoints.

**Q13. How does a nested comment work?** Each reply references its parent comment ID. React finds children and renders recursively. Member 4 owns comment creation and validation; our preview displays them and moderation preserves that relation.

**Q14. Why use repository and service layers?** Repository contains persistence queries; service holds validation and business rules. Both memory/Mongo adapters can use the same logic; independent tests become easy.

**Q15. How do pagination and sorting work?** Filter by community and active status, sort by date/score with tie-breaker, skip `(page-1)*limit` and limit results; count total pages.

**Q16. What is middleware?** A function between request and route handler. It can validate auth, attach user identity, continue via `next()`, or reject errors.

**Q17. What is CORS?** Browser cross-origin policy. Express allows frontend origin to call backend on another port. It is not authentication.

**Q18. Why use async/await?** Database and HTTP operations are asynchronous. Await gives their results in readable sequential code while Node can handle other work.

**Q19. How do React state and effects work?** State stores UI data; setState triggers render. Effects retrieve data on dependency changes. The returned community flags determine buttons and sidebar.

**Q20. What is the most important test?** Ordinary member cannot remove content; creator can only remove content in their own community. Also show duplicate joins do not inflate counts.

**Q21. What happens if MongoDB is down?** Backend startup fails if unable to connect; runtime errors are returned as 500. Memory demo works independently. In a production project handle connection/retry and operational monitoring.

**Q22. What is not your responsibility?** Registration/login, real post creation and editing, full comment writing and voting, AI summaries and chat; those belong to the other members. Our fixture/preview code is temporary for development.

## 13. How to study effectively

First run the app and complete the demonstration without reading code. Next read the models, service, repository and routes; follow one Create and one Join request through all files. Then explain moderation in your own words and prove 403 in Swagger. Read the React components and follow state updates. Finally run the tests and practice the questions without looking. Don't memorize all lines; understand the reason behind each important operation.

Source: Web Development Fall 26 Project, page 1 (requirements), page 4 (deliverables), page 5 (individual discussion); Reddit_Project_Distribution.html (Member 2 allocation). Implementation choices such as soft deletion, creator auto-join, public read, demo accounts and memory mode were selected for this starter, not prescribed by the teacher.
