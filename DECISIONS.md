# Architectural & Stack Decisions

| Area | Decision | Notes / Rationale |
|---|---|---|
| **Backend Runtime & API** | Node.js (ESM), Express 5 | Lightweight REST API in `Backend/` |
| **Database** | MongoDB + Mongoose 9 | Stores `User`, `Order`, `Payment`, `ReturnRequest`, `Refund`, `Ticket`, `Conversation`, and `Message` |
| **Authentication** | JWT (`jsonwebtoken`) + `bcryptjs` | Token stored in `localStorage` on frontend for MVP simplicity |
| **Frontend** | React 19 + Vite 8 + Tailwind CSS 4 + `react-router-dom` | Minimal setup, no extra UI component library |
| **Agent Orchestration** | LangChain + LangGraph (`@langchain/langgraph`) | Explicit state graph: context → RAG → structured `decide` → action/reply or escalate |
| **Structured Output** | Zod (`withStructuredOutput`) | Enforces `{ action, reason, confidence }` decision schema |
| **RAG Store** | Local JSON cosine-similarity store in `Backend/rag/index/vectors.json` | Uses `GoogleGenerativeAIEmbeddings` (`gemini-embedding-001`), ~500 char chunks / 50 overlap, zero extra vector/splitter packages |
| **Data Access Security** | Server-injected `userId` | `userId` comes from verified JWT (`req.user`), never from LLM arguments |
| **External Systems Simulation** | MongoDB-backed simulation | Carrier tracking events, payment attempts/failures, prepaid return labels, and refund lifecycles simulated in MongoDB (no Stripe/carrier APIs) |
| **AI Mutation Guardrail** | Explicit user confirmation | Chat agent asks for confirmation before executing state-changing actions (`cancel_order`, `submit_return`, `initiate_refund`) |
| **LLM Provider** | Google Gemini (`@langchain/google-genai` ^2.3.8, `gemini-2.5-flash`) | Supports both chat (`gemini-2.5-flash`) and embeddings (`gemini-embedding-001`) using `GOOGLE_API_KEY` |
| **Backend Packages (Phase 0)** | `langchain` ^1.6.9, `@langchain/core` ^1.5.1, `@langchain/langgraph` ^1.7.7, `@langchain/google-genai` ^2.3.8, `zod` ^4.6.7, `jsonwebtoken` ^9.0.3, `bcryptjs` ^3.0.3 | Installed per `plan.md` Phase 0 |
| **Frontend Packages (Phase 0)** | `react-router-dom` ^7.18.7 | Installed per `plan.md` Phase 0 |
| **MVP Scope** | Dev-only, MongoDB-simulated support flows | Extended per user approval (Phases A–F); no deployment, streaming, or external payment/carrier APIs |

