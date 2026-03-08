# Cave Style Advisor

AI-powered hairstyle recommendation tool for Cave Men's Salon.

## Setup

```bash
npm install
cp .env.local.example .env.local
# Edit .env.local and add your Anthropic API key
npm run dev
```

Open http://localhost:3000

## Deploy to Vercel (Recommended)

1. Push this folder to a GitHub repo
2. Go to vercel.com → New Project → Import your repo
3. Add environment variable: `ANTHROPIC_API_KEY` = your key
4. Deploy — you'll get a live URL in ~60 seconds

## Environment Variables

| Variable | Where to get it |
|---|---|
| `ANTHROPIC_API_KEY` | https://console.anthropic.com |

## How It Works

- **Frontend** (`pages/index.js`): UI only. Sends photo + chip selections to `/api/analyze`
- **Backend** (`pages/api/analyze.js`): Calls Anthropic API server-side. API key never exposed to browser
- **No database** — fully stateless

## Because, men deserve better.
