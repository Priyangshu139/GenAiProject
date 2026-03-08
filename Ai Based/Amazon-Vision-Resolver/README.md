# Amazon Agentic Vision-Resolver

Multimodal AI agent (Tier-2 Amazon Support) — Gemini 2.5 + LangGraph + ChromaDB + Next.js.

## Quick Start

### 1. Add your Gemini API key

Create a file named `.env` in the root directory and add your key:

```env
GOOGLE_API_KEY=your_key_here
```

### 2. Build & run

```bash
docker-compose up --build -d
```

### 3. Ingest the product catalog into ChromaDB

```bash
docker exec amazon-vision-resolver-backend-1 python -c "from vector_store.chroma_store import init_vector_store; init_vector_store()"
```

### 4. Open the UI

```
http://localhost:3000
```

### Ports

| Service  | Port |
|----------|------|
| Frontend | 3000 |
| Backend  | 8000 |
