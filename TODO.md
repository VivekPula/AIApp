# TODO

Checklist based on `plan.md`. Work phase by phase and stop at each phase's stop point for review.

## Phase 0: Setup
- [x] Choose LLM provider (Google Gemini) and create `Backend/.env.example`
- [x] Install backend packages (`langchain`, `@langchain/core`, `@langchain/langgraph`, `@langchain/google-genai`, `zod`, `jsonwebtoken`, `bcryptjs`)
- [x] Install frontend package (`react-router-dom`)
- [x] Create `Backend/` folders: `agent/`, `rag/`, `knowledge/`, `routes/`, `middleware/`, `scripts/`
- [x] Create and run `Backend/scripts/seed.js` (2 customers, 1 support, 1 admin, 4 orders)

## Phase 1: Backend Core
- [x] Create `Backend/models/Message.js`
- [x] Implement `POST /api/auth/login`, `middleware/auth.js`, and `middleware/requireRole.js`
- [x] Implement `routes/conversations.js` (`POST /`, `GET /:id`, `POST /:id/messages` with stub `runAgent`)
- [x] Remove placeholder routes (`/api/hello`, `/api/helo`) and wire `/api` routes in `Backend/app.js`
- [x] Verify auth, conversation creation, messaging, and ownership checks via curl/Postman

## Phase 2: RAG
- [x] Add 4–6 support policy Markdown files in `Backend/knowledge/`
- [x] Build `Backend/rag/ingest.js` (chunk ~500 chars / 50 overlap, embed, save local vector store to `Backend/rag/index/`) and add `"ingest"` script to `Backend/package.json`
- [x] Build `Backend/rag/retriever.js` exporting `retrieveDocs(query, k = 4)`
- [x] Add and run `Backend/rag/retriever.test.js` (target: at least 8/10 pass)

## Phase 3: LangGraph Agent
- [x] Create `Backend/agent/state.js`
- [x] Create `Backend/agent/tools.js` (`getMyOrders`, `getOrderDetails` scoped by server `userId`)
- [x] Create `Backend/agent/nodes.js` (`loadCustomerContext`, `retrieveKnowledge`, `decide`, `generateReply`, `escalateToHuman`)
- [x] Create `Backend/agent/graph.js` exporting `runAgent(...)` and support `DEBUG_AGENT=true` logging
- [x] Connect `runAgent` to `POST /api/conversations/:id/messages` and verify test scenarios

## Phase 4: React Frontend
- [x] Add router in `Frontend/src/App.jsx` (`/login`, `/chat`, `/admin`)
- [x] Create `Frontend/src/api.js` (`request()` helper with `Authorization` header from `localStorage`)
- [x] Build Login page
- [x] Build Chat page (message bubbles, auto-scroll, typing indicator, escalation banner, "New chat" button)

## Phase 5: Admin Counts
- [x] Implement `GET /api/admin/stats` protected by `requireRole("admin")`
- [x] Create `Frontend/src/pages/AdminPage.jsx` ("Resolved by AI" and "Escalated to human" cards)

## Phase 6: Basic Checks & Docs
- [x] Add tests for tool ownership and graph escalation routing
- [x] Verify 3 prompt-injection cases and 401 on missing/invalid JWT
- [x] Write `README.md` with setup, ingest, seed, and run instructions

## User-Requested Additions
- [x] Add customer signup (`POST /api/auth/signup`, `GET /api/auth/me`, `/signup` page)
- [x] Redesign Frontend UI (Customer Support editorial theme, thread sidebar, starter prompts, accessible validation)

## Extended Phases (A–F)
- [x] Phase A: Extend `Order.js`, create `Payment.js`, `ReturnRequest.js`, `Refund.js`, `Ticket.js`, and expand `seed.js`
- [x] Phase B: Order tracking, order cancellation, missing/wrong item claims, and Orders UI
- [x] Phase C: Payment status, failed payment investigation, duplicate charge reporting, and refund initiation
- [x] Phase D: Return eligibility checks, return submission + prepaid labels, refund progress, and disputed refund escalation
- [x] Phase E: Complaint/ticket creation, ticket status/notes, and `/support` staff workbench
- [x] Phase F: LangGraph `executeSupportAction` node with confirmation guardrails, security tests, and `README.md`

## Out of Scope (Do Not Build for MVP)
- Deployment, Docker, CI/CD
- External payment gateway (Stripe) or live carrier API integrations (MongoDB simulation used)
- Password reset, email verification
- Rate limiting, audit logs, monitoring
- Multilingual support, voice, file uploads
- Streaming responses
- Production secret management or HTTPS setup

