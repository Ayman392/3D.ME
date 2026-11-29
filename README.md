# 3D.me

A 3D creation studio. Turn an image, a text prompt, or a parametric CAD request into a 3D model, preview it in the browser, and export it (GLB, STL, 3MF, STEP).

Capstone project by Ayman Nasir, Anas and Talha.

## Features

- Landing page and account system (sign up, log in, Google sign-in)
- Studio dashboard for generating and previewing models
- Image to 3D and parametric CAD generation
- Model viewer with export

## Tech stack

| Part | Technology |
|---|---|
| Client | Next.js 16, React 19, Tailwind CSS 4, shadcn/ui, HeroUI |
| Server | Node.js, Express 5, TypeScript |
| Auth and database | Supabase |
| AI engine | Python, FastAPI (models by [Anas / Talha]) |

## Project structure

```
client/      Next.js web app
server/      Express API
ai-engine/   3D generation models (FastAPI)
supabase/    Database schema
```

## Getting started

1. Clone the repo and open the folder.
2. Copy `.env.example` to `.env` (in the root and in `client/`), then fill in your own keys.
3. Install and run the client:
   ```bash
   cd client
   npm install
   npm run dev
   ```
   It runs on http://localhost:3000.
4. In a second terminal, run the server:
   ```bash
   cd server
   npm install
   npm run dev
   ```
   It runs on http://localhost:4000. Check http://localhost:4000/api/health.
5. Start the AI engine as described in `ai-engine/` [add steps].

## Environment variables

See `.env.example` for the full list. Never commit your real `.env` file.

## Team

- Ayman Nasir: UI and backend
- Anas: [your part]
- Talha: [your part]

## Workflow

`main` is protected. Create a branch, open a pull request, and merge from there.
