# Medical RAG Chatbot: Local version + Cloud (AWS Bedrock) design

A medical chatbot that answers questions from your own PDF files.

- **Admin** uploads medical PDFs.
- **Client** describes symptoms in the chat and gets an answer based only on those PDFs, with the file name and page number it came from.

This project has two versions:

| | Local (built, in this repo) | Cloud (design, AWS Bedrock) |
|---|---|---|
| Where models run | My machine, with Ollama | AWS, with Amazon Bedrock |
| Embedding model | `nomic-embed-text` (768 numbers) | Amazon Titan Text Embeddings V2 (1024 numbers) |
| Chat model | `deepseek-r1:1.5b` (one model) | Claude Haiku 5.5 **or** Claude Sonnet 5.5, picked per question |
| Data privacy | Nothing leaves the machine | Data stays inside my AWS account |

The local version is what the code in this repo does. The cloud version is how I would move it to production on AWS.

> ⚠️ Learning project. Not medical advice. The bot always tells the user to see a doctor.

---

## Screenshots

| Login | Admin dashboard | Client chat |
|---|---|---|
| ![Login](docs/screenshots/login.png) | ![Admin](docs/screenshots/admin.png) | ![Client chat](docs/screenshots/client-chat.png) |

---

## Features

- Login with 2 roles: `admin` and `client`. Each role goes to its own dashboard.
- Admin can upload a PDF and see the list of uploaded PDFs.
  - Checks: must be a `.pdf`, max 20 MB, must really be a PDF file, must contain text (scanned images are rejected).
- Chat panel on the right side, always open, full height.
- Every answer shows its **sources**: which PDF and which page.
- Follow-up questions work ("what about headache too?"). The last 6 messages are sent with the question.
- Chat history is saved in the browser for each user (last 50 messages), so it survives a page refresh.

---

## Tech stack

| Part | Local | Cloud |
|---|---|---|
| Frontend | Next.js 16, React 19, TypeScript, Tailwind CSS | same |
| Backend | FastAPI, SQLAlchemy, Pydantic | same |
| Database | PostgreSQL + pgvector (Docker) | Amazon RDS for PostgreSQL + pgvector (both stages) |
| Embeddings | Ollama `nomic-embed-text` | Bedrock `amazon.titan-embed-text-v2:0` |
| Chat model | Ollama `deepseek-r1:1.5b` | Bedrock `anthropic.claude-haiku-5-5` + `anthropic.claude-sonnet-5-5` |
| Auth | JWT tokens, passwords hashed with bcrypt | same, secrets in AWS Secrets Manager |
| Run | Docker Compose | Start: Docker Compose on one EC2 server. Scale: same Docker images on Amazon ECS (Fargate) |

The frontend, backend code and database tables stay almost the same. Only the "AI part" changes (`ollama_service.py`).

---

## Architecture

### Local (what runs today)

```mermaid
flowchart LR
    U[Browser] --> F["Next.js frontend<br/>:3000"]
    F -- "/api/* is forwarded" --> B["FastAPI backend<br/>:8000"]
    B --> D[("PostgreSQL + pgvector")]
    B -- "embeddings + chat" --> O["Ollama<br/>(runs on host machine)"]

    subgraph Docker Compose
        F
        B
        D
    end
```

- The browser only talks to Next.js. Next.js forwards every `/api/*` call to FastAPI, so the browser never needs the backend URL.
- Frontend, backend and database run in Docker.
- Ollama runs directly on the host machine (not in Docker) so it can use the GPU. The backend reaches it through `host.docker.internal:11434`.

### Cloud (AWS Bedrock design)

I would deploy in two stages: start on one EC2 server while users are few, and move to ECS only when traffic grows.

#### Stage 1: single EC2 (low user volume, start here)

```mermaid
flowchart LR
    U[Browser] --> N["Nginx<br/>(HTTPS)"]
    subgraph EC2["One EC2 server (docker compose)"]
        N --> F["Next.js"]
        F -- "/api/*" --> B["FastAPI"]
    end
    B --> D[("RDS PostgreSQL<br/>+ pgvector")]
    B -- "embeddings + Haiku / Sonnet" --> BR["Amazon Bedrock"]
```

- Frontend and backend run with `docker compose` on one EC2 server. Changes from local: Ollama → Bedrock, and the database container → **RDS**.
- **Database is RDS from day one**, not a container on EC2. AWS handles backups, updates and storage. The app data is safe even if the EC2 server breaks, and the EC2 server stays "throwaway" (can be rebuilt any time).
- A small RDS instance is enough at the start. RDS PostgreSQL supports the pgvector extension (`CREATE EXTENSION vector;`).
- The backend connects to RDS with the same `DB_HOST`, `DB_USER`, `DB_PASSWORD` settings. No code change.
- **Nginx** in front for HTTPS (free certificate from Let's Encrypt).
- The EC2 server gets an **IAM role** to call Bedrock. No API keys.
- **Why start here:** cheapest and simplest setup for the app. One server, deploy with `git pull` + `docker compose up -d`. Enough for a few users.
- **Downsides:** if the EC2 server goes down, the app is down (the data in RDS is still safe). Can't scale frontend and backend separately. Deploys cause a short downtime.
- **First fix, still on EC2: Auto Scaling Group.** Put the EC2 server in an Auto Scaling Group behind a load balancer. If a server fails, a new one starts automatically. When traffic is high, more copies of the same server are added. This solves "one server down = app down" without changing how the app is deployed.
- **Limit:** each EC2 copy still runs frontend + backend together, so they always scale together, even if only the backend (chat + embeddings) is busy. For large scale, the app has to move to ECS (Stage 2).

**When to move to Stage 2:** traffic keeps growing, frontend and backend need to scale separately, or deploys need zero downtime.

#### Stage 2: ECS (for scale)

```mermaid
flowchart LR
    U[Browser] --> LB["Load balancer<br/>(HTTPS)"]
    LB --> F["Next.js<br/>ECS container"]
    F -- "/api/*" --> B["FastAPI<br/>ECS container"]
    B --> D[("RDS PostgreSQL<br/>+ pgvector")]
    B --> R{"Router:<br/>simple or complex?"}
    R -- simple --> H["Claude Haiku 5.5<br/>(Bedrock)"]
    R -- complex --> S["Claude Sonnet 5.5<br/>(Bedrock)"]
    B -- "embed text" --> T["Titan Embeddings V2<br/>(Bedrock)"]
    B -.-> SM["Secrets Manager<br/>JWT secret, DB password"]
```

- Same 3 parts as Stage 1, but frontend and backend run as **separate ECS services**. Each can run more copies when busy (auto-scaling), and the load balancer spreads users across them.
- Same **RDS** database as Stage 1, so no data migration when moving to ECS. At this stage, turn on Multi-AZ (a standby copy in another data center that takes over if the main one fails).
- The backend container gets an **IAM role** that is allowed to call Bedrock. No API keys stored in code or `.env`.
- Passwords and the JWT secret move from `.env` to **Secrets Manager**.
- Bedrock is a managed service: no GPU server for me to run or scale.

---

## How RAG works here

RAG = **R**etrieval **A**ugmented **G**eneration. First find the right text in the PDFs, then give that text to the LLM so it answers from it instead of from memory.

The steps are the same in both versions. Only the models change.

### 1. Admin uploads a PDF

```mermaid
flowchart LR
    A[PDF] --> B["Read text<br/>page by page"] --> C["Split into chunks<br/>800 chars, 100 overlap"] --> D["Embed each chunk"] --> E[("Save in pgvector")]
```

1. `PyPDFLoader` reads the PDF, one entry per page.
2. `RecursiveCharacterTextSplitter` cuts the text into chunks of 800 characters. Neighbour chunks share 100 characters, so a sentence cut at a border still appears whole in one chunk.
3. Every chunk becomes an embedding: a list of numbers that represents its meaning.
   - Local: `nomic-embed-text` → **768** numbers.
   - Cloud: Titan Text Embeddings V2 → **1024** numbers.
4. The document and all its chunks (text + page number + embedding) are saved in one database transaction.

Code: `backend/application/document_service.py`, `pdf_loader.py`, `ollama_service.py`

### 2. Client asks a question

```mermaid
flowchart LR
    Q[Question] --> E["Embed question"] --> S["Find 4 closest chunks<br/>(cosine distance)"] --> P["Build prompt<br/>chunks + chat history + question"] --> L["LLM"] --> A["Answer + sources"]
```

1. The question is embedded the same way. If it is a follow-up, the user's previous message is added, so "what about headache too?" still finds the right chunks.
2. pgvector finds the 4 chunks whose embeddings are closest to the question (cosine distance).
3. The prompt has: those 4 chunks, the last 6 chat messages, and the question. It tells the model to use **only** this context and to say so if the answer is not there.
4. The LLM writes the answer.
   - Local: `deepseek-r1`. Its `<think>...</think>` reasoning is removed before sending.
   - Cloud: Haiku or Sonnet, chosen by the router (see below).
5. The answer is returned together with the sources (file + page).

Code: `backend/application/chat_service.py`

---

## Cloud version in detail

### Embeddings: Titan Text Embeddings V2

- Model ID: `amazon.titan-embed-text-v2:0`
- Output size can be 256, 512 or **1024**. I use 1024 for the best search quality.
- With LangChain this is a small swap: `OllamaEmbeddings` → `BedrockEmbeddings` (from `langchain-aws`).

**Important when switching:** embeddings from two different models can't be compared. So:
1. Change the column size in `backend/domain/models/document.py`: `Vector(768)` → `Vector(1024)` (`embed_dim` in `config.py`).
2. **Re-embed every PDF** with Titan. Old 768-number vectors are useless for the new model.
3. Remove the `search_document:` / `search_query:` prefixes. Those are only for `nomic-embed-text`.

### (Optional) Reranking with Cohere Rerank

An extra step to improve search quality:

```
vector search: get top 20 chunks  →  Cohere Rerank 3.5 (cohere.rerank-v3-5:0) reorders them  →  keep best 4
```

- Vector search is fast but rough. A reranker reads the question and each chunk together, so it judges better which chunk really answers the question.
- Note: Cohere Rerank is **not** an embedding model. It only re-orders chunks that were already found.

### Chat: why two models (Haiku + Sonnet)?

Not every question needs the most powerful model.

| | Claude Haiku 5.5 | Claude Sonnet 5.5 |
|---|---|---|
| Bedrock model ID | `anthropic.claude-haiku-5-5` | `anthropic.claude-sonnet-5-5` |
| Good at | Short, direct questions | Questions that need reasoning |
| Speed | Faster | Slower |
| Cost | Much cheaper (about 20x on Anthropic's list price; check AWS Bedrock pricing) | More expensive |
| Example | "What are the symptoms of flu?" | "I have fever, joint pain and a rash after travelling. Dengue or chikungunya? What is the difference?" |

- Most chat questions are simple. Sending them to Haiku keeps cost low and answers fast.
- Hard questions go to Sonnet, so quality stays high where it matters.
- Using only Sonnet: good answers but expensive. Using only Haiku: cheap but weaker on hard questions. Routing gives the best of both.

### How the router decides: simple or complex?

The router runs **before** the LLM call. It is plain Python rules, no extra AI call, so it costs nothing and adds no delay.

A question is **complex** if any of these is true:

| Rule | Why |
|---|---|
| 3 or more symptoms mentioned | Needs to combine information |
| Words like "compare", "difference", "why", "which is more likely", "vs" | Needs reasoning, not just a lookup |
| Mentions medicines, pregnancy, children, elderly, existing disease | Higher risk, answer must be careful |
| Long question (more than ~40 words) | Usually a detailed case |
| Long conversation (more than 4 earlier messages) | Needs to follow the whole history |
| Red-flag symptoms ("chest pain", "can't breathe", "fainted") | Always use the best model, and show "seek urgent care" |

Otherwise it is **simple** → Haiku.

```python
COMPLEX_WORDS = ["compare", "difference", "why", "which is more likely", " vs ",
                 "medicine", "tablet", "pregnant", "child", "diabetes"]
RED_FLAGS = ["chest pain", "can't breathe", "fainted", "blood in"]

HAIKU = "anthropic.claude-haiku-5-5"
SONNET = "anthropic.claude-sonnet-5-5"


def pick_model(question: str, history: list) -> str:
    text = question.lower()
    if any(flag in text for flag in RED_FLAGS):
        return SONNET
    if any(word in text for word in COMPLEX_WORDS):
        return SONNET
    if len(question.split()) > 40 or len(history) > 4:
        return SONNET
    if text.count(",") + text.count(" and ") >= 2:   # rough "3+ symptoms" check
        return SONNET
    return HAIKU
```

**Safety net (escalation):** if Haiku answers "I could not find this in the documents" but the search did find chunks, ask Sonnet once more. Haiku sometimes misses an answer that is there.

**Option B, for later:** instead of keyword rules, ask Haiku first to label the question `simple` or `complex` (one short, cheap call), then route. Smarter, but adds a small delay and cost on every question. I would start with rules and switch only if the logs show the rules route badly.

**How I would check the router works:** log which model answered each question. Take a sample of Haiku answers and check they are good enough. If many are weak, make the rules stricter.

### Small differences when calling Claude

- Claude models don't use the `temperature` setting like the local model. "Stick to the documents" comes from the prompt instead (it already says: use ONLY the context).
- No `<think>` tags to remove. Claude returns the answer text directly.
- Same prompt template, same 4 chunks, same last 6 messages.

### Local vs cloud: trade-offs

| | Local (Ollama) | Cloud (Bedrock) |
|---|---|---|
| Cost | Free after hardware | Pay per token |
| Answer quality | OK, small 1.5B model can be wrong | Much better |
| Speed | Depends on my GPU | Fast, AWS scales it |
| Privacy | Nothing leaves the machine | Stays inside my AWS account and region |
| Many users at once | No, one machine | Stage 1 (one EC2): a few users. Stage 2 (ECS): many users |
| Setup | Install Ollama + pull models | AWS account, IAM role, enable model access in Bedrock |

---

## Project structure

```
backend/
  app.py              FastAPI app: creates tables and default users on start
  config.py           settings read from .env
  routers/            API endpoints (auth, documents, chat)
  application/        logic: auth, PDF ingestion, chat (RAG), Ollama calls
  domain/             database models (SQLAlchemy) and schemas (Pydantic)
  dependencies/       DB session, "who is logged in", "is admin" checks
frontend/app/
  login/              login page
  admin/              admin dashboard + PDF upload
  client/             client dashboard
  chat/               chat panel
  lib/                api calls (makeReq), saved session, chat history
sample_data/          example PDF to test with
docker-compose.yml    database + backend + frontend
```

Backend layers: `routers` (HTTP in/out) → `application` (logic) → `domain` (database).

For the cloud version, only `application/ollama_service.py` is replaced (by a Bedrock version with the router) and `embed_dim` changes to 1024. Routers, database code and frontend stay the same. This is why I kept all model calls in one file.

---

## Run it locally

**Needs:** Docker Desktop and [Ollama](https://ollama.com).

1. Download the models:
   ```bash
   ollama pull nomic-embed-text
   ollama pull deepseek-r1:1.5b
   ```
2. Create your `.env` and change the passwords:
   ```bash
   cp .env.example .env
   ```
3. Start everything:
   ```bash
   docker compose up --build
   ```
4. Open http://localhost:3000
5. Log in as **admin** (values from `.env`) and upload `sample_data/common_conditions_guide.pdf`.
6. Log out, log in as **client** and ask something like: *"I have fever and a sore throat, what could it be?"*

Notes:
- API docs (Swagger): http://localhost:8000/docs
- Postgres is on host port **5433** (not 5432), in case Postgres is already installed on your machine.

---

## API endpoints

All routes start with `/api`. Every route except login needs `Authorization: Bearer <token>`.

| Method | Route | Who | What |
|---|---|---|---|
| POST | `/api/auth/login` | anyone | username + password → JWT token |
| GET | `/api/auth/me` | logged in | current user |
| POST | `/api/documents/upload` | admin | upload a PDF |
| GET | `/api/documents` | admin | list uploaded PDFs |
| POST | `/api/chat` | logged in | question + history → answer + sources |

The API stays the same in the cloud version. Optionally `/api/chat` could also return which model answered (`haiku` / `sonnet`), useful for debugging.

---

## Why I built it this way

- **pgvector instead of a separate vector database:** users, documents and embeddings all live in one Postgres. One less service to run. On AWS, RDS PostgreSQL supports pgvector, so this choice carries over.
- **Small chunks with overlap:** small chunks give more precise search results. Overlap keeps sentences from being cut in half.
- **`search_document:` / `search_query:` prefixes:** `nomic-embed-text` works better when told whether a text is a stored document or a search question.
- **Low temperature (0.2):** for medical answers I want the model to stick to the documents, not be creative.
- **All model calls in one file (`ollama_service.py`):** switching from Ollama to Bedrock means changing one file.
- **Two models in the cloud (Haiku + Sonnet):** cheap and fast for most questions, strong model only when needed.
- **Admin check reads the role from the database**, not from the token. If a user's role changes, it applies right away.
- **Next.js forwards `/api` to the backend**, so the browser talks to one origin only (no CORS setup needed).
- **Passwords hashed with bcrypt**, and the login error is the same for "wrong username" and "wrong password".

---

## Disclaimer

This is a learning project, not a medical product. Answers can be wrong. Always consult a doctor.
