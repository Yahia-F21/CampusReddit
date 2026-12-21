# CampusReddit — Team Contributions

> Update the placeholder student names below with each team member's actual name and student ID before final submission.

| Member | Student Name | Role / Module | Official Requirements Covered |
|---|---|---|---|
| **Member 1** | _[Enter name]_ | Accounts, Profiles & Search | Req 1, 2, 10 |
| **Member 2** | _[Enter name]_ | Communities & Moderation | Req 3, 4, 6, 14 |
| **Member 3** | _[Enter name]_ | Posts, Global Feed & AI Summarization | Req 5, 7, 12, 13 (posts), AI |
| **Member 4** | _[Enter name]_ | Voting, Nested Discussions & Private Chat (Bonus) | Req 8, 9, 11, 13 (comments), Chat Bonus |

---

## Member 1 — Accounts, Profiles & Search
- **Backend:** `authRoutes.js`, `userRoutes.js`, `searchRoutes.js`, `authController.js`, `userController.js`, `searchController.js`, `authService.js`, `userService.js`, `searchService.js`, `authMiddleware.js`, `models/User.js`
- **Frontend:** `LoginPage.jsx`, `RegisterPage.jsx`, `ProfilePage.jsx`, `EditProfilePage.jsx`, `SearchPage.jsx`, `AuthContext.jsx`, `ProtectedRoute.jsx`, `Navbar.jsx`
- **Endpoints:** `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/users`, `GET /api/users/me`, `PATCH /api/users/me`, `GET /api/users/:id`, `GET /api/search`
- **Tests:** `server/tests/accountsSearch.test.js`

## Member 2 — Communities & Moderation
- **Backend:** `communityRoutes.js`, `communityService.js`, `repositories/communityMongoRepo.js`, `models/Community.js`, `models/Membership.js`
- **Frontend:** `CommunitiesPage.jsx`, `CommunityView.jsx`, `CreateCommunity.jsx`, `Sidebar.jsx`
- **Endpoints:** `GET /api/communities`, `POST /api/communities`, `GET /api/communities/:id`, `PUT /api/communities/:id/membership`, `DELETE /api/communities/:id/membership`, `GET /api/communities/:id/posts`, `POST /api/communities/:id/posts`, `DELETE /api/communities/:id/moderation/:type/:itemId`
- **Tests:** `server/tests/community.test.js`

## Member 3 — Posts, Global Feed & AI Summarization
- **Backend:** `postRoutes.js`, `postController.js`, `postService.js`, `aiService.js`, `models/Post.js`
- **Frontend:** `HomePage.jsx` (global feed), `PostDetailPage.jsx`, `PostCard.jsx`, `services/postService.js`
- **Endpoints:** `GET /api/posts`, `POST /api/posts`, `GET /api/posts/:id`, `PATCH /api/posts/:id`, `DELETE /api/posts/:id`, `POST /api/posts/:id/summarize`
- **AI Integration:** Server-side generative AI summarization supporting Gemini (`GEMINI_API_KEY`) and OpenAI (`OPENAI_API_KEY`) with timeout handling and safe error responses (API key never exposed to client).
- **Tests:** `server/tests/post.test.js`

## Member 4 — Voting, Discussions & Private Chat (Bonus)
- **Backend:** `voteRoutes.js`, `commentRoutes.js`, `chatRoutes.js`, `voteController.js`, `commentController.js`, `chatController.js`, `voteService.js`, `commentService.js`, `chatService.js`, `socket.js`, `models/Vote.js`, `models/Comment.js`, `models/Conversation.js`, `models/Message.js`
- **Frontend:** `VoteControls.jsx`, `CommentSection.jsx`, `CommentItem.jsx`, `CommentForm.jsx`, `ChatPage.jsx`, `ChatPanel.jsx`
- **Endpoints:** `PUT/GET /api/posts/:id/vote`, `GET/POST /api/posts/:id/comments`, `PATCH/DELETE /api/comments/:id`, `GET/POST /api/conversations`, `GET/POST /api/conversations/:id/messages`, plus authenticated Socket.IO events (`conversation:join`, `message:send`, `message:new`, `typing:start`, `typing:stop`)
- **Tests:** `server/tests/vote.test.js`, `server/tests/comment.test.js`, `server/tests/chat.test.js`, `server/tests/integration.test.js`

---

## Shared Deliverables
- **Consolidated Swagger / OpenAPI 3.0.3:** `server/docs/swaggerSpec.js` (live at `/api-docs`) and exported to `docs/openapi.json`
- **Database Schema Diagram:** `docs/schema.svg` (all 8 MongoDB collections)
- **Automated Test Results:** `docs/test-results.txt`
