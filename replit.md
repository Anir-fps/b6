# FoxPrompt

A prompt-sharing web platform where users can discover, submit, copy, and AI-enhance prompts for tools like Midjourney, DALL-E, Stable Diffusion, and more.

## Stack

- **Frontend**: React + Vite + Tailwind CSS + shadcn/ui (port 5000)
- **Backend**: Express API server (port 3001, proxied via Vite at `/api`)
- **Database**: PostgreSQL via Drizzle ORM (Replit built-in)
- **AI**: OpenAI (prompt enhancement feature)
- **Auth**: Session-based (express-session)

## Project layout

```
artifacts/
  foxprompt/      React + Vite frontend
  api-server/     Express API server
lib/
  db/             Drizzle schema + client (DATABASE_URL)
  api-zod/        Shared Zod schemas
  api-spec/       API type specs
  api-client-react/  React query hooks
  integrations-openai-ai-server/  OpenAI client wrapper
```

## How to run

The workflow `Start application` runs `bash start.sh`, which:
1. Starts the pre-built API server (`artifacts/api-server/dist/index.mjs`) on port 3001 in the background
2. Starts the Vite dev server on port 5000 in the foreground

> **Note**: `waitForPort` is intentionally omitted from the workflow — Replit's platform-side port health check was unreliable for this app. The workflow starts without waiting on a port; both servers come up within ~1 second.

## Rebuild API server

When API server code changes, rebuild before restarting:
```bash
cd artifacts/api-server && pnpm run build
```

## Push DB schema

```bash
cd lib/db && pnpm run push
```

## Required secrets

| Secret | Purpose |
|--------|---------|
| `SESSION_SECRET` | Express session signing |
| `OPENAI_API_KEY` | Prompt enhancement feature |

## Optional env vars

- `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` — Google OAuth sign-in
- `LOG_LEVEL` — pino log level (default: info)

## User preferences

- Keep the existing monorepo structure (pnpm workspace)
- Do not migrate to a different database; use Replit's built-in PostgreSQL
