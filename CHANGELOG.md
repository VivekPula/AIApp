# Changelog

All notable changes to this project will be documented in this file.

## 2026-12-03
- **Phase 5 (Admin Counts) completed:**
  - Added `Backend/routes/admin.js` (`GET /api/admin/stats` protected by `auth` + `requireRole('admin')`) and mounted `/api/admin` in `Backend/app.js`.
  - Implemented `Frontend/src/pages/AdminPage.jsx` showing "Resolved by AI" and "Escalated to human" cards.
  - Updated `Frontend/src/pages/LoginPage.jsx` to redirect `admin` role logins to `/admin`.
  - Verified `401`/`403`/`200` responses, live count increments after resolved/escalated conversations, and Frontend `oxlint` + `vite build`.
- **Phase 4 (React Frontend) completed:**
  - Added `Frontend/src/api.js` (`request()` helper reading `token` from `localStorage`).
  - Added `Frontend/src/pages/LoginPage.jsx`, `Frontend/src/pages/ChatPage.jsx`, and placeholder `Frontend/src/pages/AdminPage.jsx`.
  - Updated `Frontend/src/App.jsx` with React Router routes (`/login`, `/chat`, `/admin`).
  - Added `GET /api/conversations` to `Backend/routes/conversations.js` to load the current conversation on `/chat` visit.
  - Verified `oxlint`, `vite build`, and `GET /api/conversations`.
- **Phase 3 (LangGraph Agent) completed:**
  - Added `Backend/agent/state.js` defining `AgentState` (`Annotation.Root`).
  - Added `Backend/agent/tools.js` with `getMyOrders` and `getOrderDetails` scoped by server `userId`.
  - Added `Backend/agent/nodes.js` (`loadCustomerContext`, `retrieveKnowledge`, `decide` with `RETRIEVAL_SCORE_THRESHOLD = 0.5` and Zod structured output, `generateReply` with source citations and prompt-injection defense, `escalateToHuman`, and `DEBUG_AGENT=true` node logging).
  - Implemented `StateGraph` and `runAgent` in `Backend/agent/graph.js` and wired status/summary persistence into `Backend/routes/conversations.js`.
  - Verified all 5 Phase 3 scenarios (Alice order status, return policy citation, Bob order refusal, human escalation, uncovered question escalation) and `DEBUG_AGENT=true` logs.
- **Phase 2 (RAG) completed:**
  - Completed `Backend/knowledge/` with 6 Markdown docs (preserving existing `account_help.md`, `return_and_refund_policy.md`, `shipping_policy.md`, `when_to_contact_a_human.md` and adding `cancellation_policy.md`, `payment_faq.md`).
  - Added `Backend/rag/embeddings.js` (`gemini-embedding-001`), `Backend/rag/ingest.js` (500-char/50-overlap chunking + JSON persistence to `Backend/rag/index/vectors.json`), and `"ingest"` script in `Backend/package.json`.
  - Added `Backend/rag/retriever.js` (`retrieveDocs(query, k = 4)`) and `Backend/rag/retriever.test.js`.
  - Ran ingestion (6 files -> 17 chunks) and `retriever.test.js` (10/10 passed).
- **Phase 1 (Backend Core) completed:**
  - Added `Backend/models/Message.js`.
  - Implemented `Backend/routes/auth.js` (`POST /api/auth/login` returning JWT and sanitized user object).
  - Implemented `Backend/middleware/auth.js` and `Backend/middleware/requireRole.js`.
  - Implemented `Backend/routes/conversations.js` (`POST /api/conversations`, `GET /api/conversations/:id`, `POST /api/conversations/:id/messages`) with ownership enforcement (`403`) and Phase 1 stub `runAgent` in `Backend/agent/graph.js`.
  - Replaced placeholder routes in `Backend/app.js` with `/api/auth` and `/api/conversations`.
  - Verified login, auth rejection (`401`), conversation creation, message stub reply, history retrieval, and cross-user access denial (`403`).
- **Phase 0 (Setup) completed:**
  - Chose Google Gemini (`@langchain/google-genai`) as the LLM and embeddings provider.
  - Added `Backend/.env.example` with `PORT`, `MONGO_URI`, `JWT_SECRET`, `GOOGLE_API_KEY`, `DEBUG_AGENT`.
  - Installed backend packages (`langchain`, `@langchain/core`, `@langchain/langgraph`, `@langchain/google-genai`, `zod`, `jsonwebtoken`, `bcryptjs`) and frontend package (`react-router-dom`).
  - Created `Backend/agent/`, `Backend/rag/`, `Backend/knowledge/`, `Backend/routes/`, `Backend/middleware/`, and `Backend/scripts/`.
  - Fixed `Backend/models/User.js`, `Backend/models/Order.js`, and `Backend/models/Conversation.js` to register models via `mongoose.model(...)` instead of `new mongoose.Model(...)`.
  - Created and ran `Backend/scripts/seed.js`, seeding 4 users (`alice@test.com`, `bob@test.com`, `support@test.com`, `admin@test.com`) and 4 orders (`ORD-1001`, `ORD-1002`, `ORD-1003`, `ORD-2001`).
- Added `plan.md` outlining the 6-phase MVP implementation plan.
- Added project tracking files (`STATUS.md`, `CHANGELOG.md`, `TODO.md`, `DECISIONS.md`) and `.agent/` context rules and status workflow.

## Prior Commits
- `f9fe6cb` — Added MongoDB connection config (`Backend/config/db.js`), Mongoose models (`User.js`, `Order.js`, `Conversation.js`), placeholder Express routes (`Backend/app.js`), and frontend `HomePage.jsx`.
- `9161f6d` — Initialized basic `Backend` (Express/Mongoose) and `Frontend` (React/Vite/Tailwind) project structure.

