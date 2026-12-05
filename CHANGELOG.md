# Changelog

All notable changes to this project will be documented in this file.

## 2026-12-06
- **Phase F & Phase 6 (LangGraph Action Node, Guardrails, Tests & README) completed:**
  - Added `getMyPayments` in `Backend/agent/tools.js` and expanded `Backend/agent/state.js`, `nodes.js`, and `graph.js` with `executeSupportAction` and explicit 2-step user confirmation guardrails (`hasExplicitConfirmation`) for `cancel_order`, `submit_return`, and `initiate_refund`.
  - Updated `Backend/routes/conversations.js` to preserve escalated ticket summaries on `Conversation`.
  - Added `Backend/tests/agent.test.js` (`"test": "node tests/agent.test.js"` in `Backend/package.json`) and verified all 9 test groups (tool ownership, graph routing, confirmation guardrails, `401` across all protected routes, live escalation, and 3 prompt-injection tests).
  - Created `README.md` with setup, `.env`, `npm run ingest`, `node scripts/seed.js`, run, and test instructions.
- **Phase E (Complaint & Ticket Management + Support Staff Workbench) completed:**
  - Added `formatTicket`, `getMyTickets`, `getTicketDetails`, `createTicket`, and `addTicketNote` in `Backend/agent/tools.js`.
  - Created `Backend/routes/tickets.js` (`/api/tickets`) and `Backend/routes/support.js` (`/api/support` protected by `requireRole('support', 'admin')`) and mounted them in `Backend/app.js`.
  - Created `Frontend/src/components/TicketsDrawer.jsx` (wired into `ChatPage.jsx`) and `Frontend/src/pages/SupportPage.jsx` (`/support` route in `App.jsx`).
  - Updated `LoginPage.jsx` to route `support` users to `/support` (and added `support@test.com` demo quick-fill) and added `"Support Queue"` link in `AdminPage.jsx`.
  - Verified `oxlint` (0 warnings, 0 errors), `vite build`, and live `/api/tickets` + `/api/support` RBAC, ownership, ticket, chat reply, and return approval checks.
- **Phase D (Returns & Refunds Workflow) completed:**
  - Added `formatReturnRequest`, `getMyReturns`, `checkReturnEligibility`, `submitReturnRequest`, and `escalateDisputedRefund` in `Backend/agent/tools.js`.
  - Created `Backend/routes/returns.js` (`/api/returns`, `/api/returns/:orderNumber/eligibility`), added `POST /api/refunds/:refundNumber/dispute` to `Backend/routes/refunds.js`, and mounted `/api/returns` in `Backend/app.js`.
  - Updated `Backend/knowledge/return_and_refund_policy.md` and `Backend/knowledge/cancellation_policy.md`, re-ran `npm run ingest` (17 chunks), and verified `retriever.test.js` (10/10).
  - Updated `Frontend/src/components/OrdersDrawer.jsx` with return eligibility check, item selection return form, prepaid label display, 4-step Refund Progress tracker, and refund dispute form.
  - Verified `oxlint` (0 warnings, 0 errors), `vite build`, and live `/api/returns` + `/api/refunds/:refundNumber/dispute` tests.

## 2026-12-05
- **Phase C (Payment Support) completed:**
  - Added `formatPayment`, `formatRefund`, `getPaymentStatus`, `investigateFailedPayment`, `reportDuplicatePayment`, `getRefundStatus`, and `initiateRefund` in `Backend/agent/tools.js`.
  - Created `Backend/routes/payments.js` (`/api/payments/:orderNumber`, `GET /investigate`, `POST /report-duplicate`) and `Backend/routes/refunds.js` (`GET /api/refunds`, `GET /api/refunds/:identifier`, `POST /api/refunds`) and mounted them in `Backend/app.js`.
  - Updated `Frontend/src/components/OrdersDrawer.jsx` with payment status badges, failed-payment investigation, duplicate-charge reporting, refund status cards, and eligible refund initiation.
  - Verified `oxlint` (0 warnings, 0 errors), `vite build`, and all `/api/payments` and `/api/refunds` ownership, failure investigation, duplicate flagging, and refund eligibility checks.
- **Phase B (Order Management) completed:**
  - Extended `Backend/agent/tools.js` (`formatOrder`, `getOrderTracking`, `cancelOrder`, `reportOrderIssue`) scoped by server `userId`.
  - Created `Backend/routes/orders.js` (`GET /api/orders`, `GET /api/orders/:orderNumber`, `GET /api/orders/:orderNumber/tracking`, `POST /api/orders/:orderNumber/cancel`, `POST /api/orders/:orderNumber/report-issue`) and mounted `/api/orders` in `Backend/app.js`.
  - Created `Frontend/src/components/OrdersDrawer.jsx` and wired the **Orders** drawer into `Frontend/src/pages/ChatPage.jsx`.
  - Verified `oxlint` (0 warnings, 0 errors), `vite build`, and all `/api/orders` ownership, tracking, cancellation, and item-issue endpoints.
- **Phase A (Data Models & Expanded Seed Data) completed:**
  - Extended `Backend/models/Order.js` with `carrier`, `trackingNumber`, `estimatedDelivery`, `deliveredAt`, `cancelledAt`, `cancellationReason`, `trackingEvents[]`, and `items[].isReturnable`.
  - Created `Backend/models/Payment.js`, `Backend/models/ReturnRequest.js`, `Backend/models/Refund.js`, and `Backend/models/Ticket.js`.
  - Expanded `Backend/scripts/seed.js` with 6 orders, 7 payments (including failed & duplicate charges), 1 return (`RET-1001`), 1 refund (`REF-1001`), and 1 ticket (`TKT-1001`), and verified seeding against MongoDB.
  - Updated `plan.md`, `DECISIONS.md`, and `TODO.md` to add Phases A–F with MongoDB simulation and explicit AI mutation confirmation.
- **Signup & UI Redesign (user-requested):**
  - Added `POST /api/auth/signup` (server-enforced `customer` role, `409` duplicate email guard, `bcryptjs` hashing) and `GET /api/auth/me` to `Backend/routes/auth.js`.
  - Configured warm stone-and-pine design tokens, `Fraunces` / `Plus Jakarta Sans` / `JetBrains Mono` typography, and `:user-invalid`/`:user-valid` form styling in `Frontend/index.html` and `Frontend/src/index.css`.
  - Added `Frontend/src/components/BrandMark.jsx`, `Frontend/src/components/AuthShell.jsx`, `Frontend/src/components/PasswordField.jsx`, and `Frontend/src/pages/SignupPage.jsx` (`/signup` route in `Frontend/src/App.jsx`).
  - Upgraded `Frontend/src/pages/LoginPage.jsx` (accessible validation, password visibility toggle, seeded demo quick-fill), `Frontend/src/pages/ChatPage.jsx` (two-pane thread history sidebar, starter prompts, policy/order badge formatting, IME-safe auto-sizing composer), and `Frontend/src/pages/AdminPage.jsx` (operations header, live refresh, outcome distribution bar, `403` guard).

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

