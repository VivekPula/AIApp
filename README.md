# Customer Support AI App

Full-stack customer support platform built with **Node.js / Express 5**, **MongoDB / Mongoose**, **LangGraph**, **Google Gemini**, and **React 19 / Vite / Tailwind CSS 4**.

Logged-in customers can chat with an AI support assistant backed by a local RAG knowledge base, inspect live order tracking, cancel eligible orders, investigate failed or duplicate payments, submit return requests with prepaid labels, track or dispute refunds, file complaints/tickets, and escalate to human support. Support staff and admins have dedicated role-protected consoles (`/support` and `/admin`).

---

## Architecture Overview

- **Backend (`Backend/`):**
  - **Auth & RBAC (`routes/auth.js`, `middleware/`):** JWT authentication (`jsonwebtoken` + `bcryptjs`) supporting customer signup (`POST /api/auth/signup`), login (`POST /api/auth/login`), and role guards (`customer`, `support`, `admin`).
  - **RAG Pipeline (`rag/` & `knowledge/`):** Embeds 6 Markdown policy docs (`gemini-embedding-001`, ~500-char chunks with 50-char overlap) into `Backend/rag/index/vectors.json` using cosine-similarity retrieval (`retrieveDocs`).
  - **LangGraph Support Agent (`agent/`):** Stateful `StateGraph`:
    `loadCustomerContext → retrieveKnowledge → decide → (executeSupportAction → generateReply | generateReply | escalateToHuman)`.
    All read/write tools are strictly scoped by server-verified JWT `userId`, and mutating actions (`cancel_order`, `submit_return`, `initiate_refund`) enforce an explicit 2-step user-confirmation guardrail.
  - **Domain APIs (`routes/`):** `/api/conversations`, `/api/orders`, `/api/payments`, `/api/refunds`, `/api/returns`, `/api/tickets`, `/api/support`, and `/api/admin`.
- **Frontend (`Frontend/`):**
  - `/login` & `/signup`: Editorial split auth layout with accessible client/server validation.
  - `/chat`: Two-pane support desk with conversation thread history, starter prompts, **Orders** drawer (tracking timeline, cancel, missing/wrong item claims, payments, returns, refund progress/disputes), and **Tickets** drawer.
  - `/support`: Support staff workbench (`support` / `admin` roles) to manage tickets, reply directly in customer chats, and update return/refund statuses.
  - `/admin`: Admin operations console (`admin` role) displaying AI-resolved vs. human-escalated counts.

---

## Prerequisites

- **Node.js** 20+
- **MongoDB** connection string (local or MongoDB Atlas)
- **Google Gemini API key** (`GOOGLE_API_KEY`)

---

## Setup & Installation

### 1. Install Dependencies

```sh
cd Backend
npm install

cd ../Frontend
npm install
```

### 2. Configure Environment Variables

Copy `Backend/.env.example` to `Backend/.env` and fill in your values:

```env
PORT=3000
MONGO_URI=your_mongodb_connection_string
JWT_SECRET=your_jwt_secret
GOOGLE_API_KEY=your_gemini_api_key
DEBUG_AGENT=false
```

*(Optional)* For `Frontend/`, configure `VITE_API_URL` in `Frontend/.env` if the backend is not running on `http://localhost:3000`.

### 3. Ingest Support Policy Docs

```sh
cd Backend
npm run ingest
```

This builds the vector index at `Backend/rag/index/vectors.json`.

### 4. Seed Sample Data (Development Only)

```sh
cd Backend
node scripts/seed.js
```

Seeded accounts (all use password `password123`):
- **Customer:** `alice@test.com` (orders `ORD-1001`–`ORD-1005`, failed payment, duplicate charge, active return/refund, ticket `TKT-1001`)
- **Customer:** `bob@test.com` (order `ORD-2001`)
- **Support Staff:** `support@test.com` (routes to `/support`)
- **Admin:** `admin@test.com` (routes to `/admin`)

---

## Running the App

Start the backend and frontend in separate terminals:

```sh
# Terminal 1 (Backend on PORT=3000)
cd Backend
npm run dev

# Terminal 2 (Frontend Vite dev server)
cd Frontend
npm run dev
```

---

## Verification & Tests

```sh
# Backend ownership, routing, confirmation guardrails, 401 auth, and prompt-injection checks
cd Backend
npm test

# RAG retrieval accuracy check
node rag/retriever.test.js

# Frontend lint & production build
cd Frontend
npm run lint
npm run build
```
