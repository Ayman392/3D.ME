# 3D.me

> A 3D creation studio. Turn an **image**, a **text prompt**, or a **parametric CAD request** into a 3D model, preview it in your browser, and export it for printing or further design work.

![Status](https://img.shields.io/badge/status-in%20development-yellow)
![Next.js](https://img.shields.io/badge/Next.js-16-black)
![React](https://img.shields.io/badge/React-19-61DAFB)
![Node](https://img.shields.io/badge/Node.js-Express%205-339933)
![Python](https://img.shields.io/badge/Python-FastAPI-009688)
![Supabase](https://img.shields.io/badge/Supabase-Auth%20%26%20DB-3ECF8E)

Capstone project by **Ayman Nasir**, **Anas**, and **Talha**.

---

## Table of Contents

1. [Overview](#overview)
2. [Features](#features)
3. [Tech Stack](#tech-stack)
4. [Architecture](#architecture)
5. [Project Structure](#project-structure)
6. [Prerequisites](#prerequisites)
7. [Getting Started](#getting-started)
8. [Environment Variables](#environment-variables)
9. [Running the Services](#running-the-services)
10. [Database (Supabase)](#database-supabase)
11. [Export Formats](#export-formats)
12. [API Reference](#api-reference)
13. [Development Workflow](#development-workflow)
14. [Troubleshooting](#troubleshooting)
15. [Roadmap](#roadmap)
16. [Team](#team)
17. [License](#license)

---

## Overview

3D.me makes 3D modeling accessible to people without a modeling background. Users sign in to a studio dashboard, describe or upload what they want, and receive a 3D model they can rotate and inspect in the browser before exporting it in a standard file format.

The platform supports three creation modes:

| Mode | Input | Output |
| --- | --- | --- |
| **Image to 3D** | A photo or illustration | A 3D mesh generated from the image |
| **Text to 3D** | A written prompt | A 3D model generated from the description |
| **Parametric CAD** | A request with dimensions and constraints | A precise, engineering-style model |

---

## Features

- **Landing page** introducing the product
- **Account system**: sign up, log in, and Google sign-in
- **Studio dashboard** for generating and managing models
- **Image to 3D** generation
- **Parametric CAD** generation
- **In-browser model viewer** for previewing results
- **Multi-format export**: GLB, STL, 3MF, STEP

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| **Client** | Next.js 16, React 19, Tailwind CSS 4, shadcn/ui, HeroUI |
| **Server** | Node.js, Express 5, TypeScript |
| **Auth & Database** | Supabase |
| **AI Engine** | Python, FastAPI |

---

## Architecture

```
┌──────────────┐      ┌──────────────┐      ┌────────────────┐
│    Client    │ ───▶ │    Server    │ ───▶ │   AI Engine    │
│  (Next.js)   │      │  (Express)   │      │   (FastAPI)    │
│  :3000       │ ◀─── │  :4000       │ ◀─── │  3D generation │
└──────┬───────┘      └──────┬───────┘      └────────────────┘
       │                     │
       └──────────┬──────────┘
                  ▼
           ┌─────────────┐
           │  Supabase   │
           │ Auth + DB   │
           └─────────────┘
```

- The **client** handles the UI, authentication flow, and 3D preview.
- The **server** exposes the REST API and coordinates between the client, Supabase, and the AI engine.
- The **AI engine** runs the generation models and returns 3D assets.
- **Supabase** provides authentication and persistent storage.

---

## Project Structure

```
3D.ME/
├── client/               # Next.js web application
├── server/               # Express + TypeScript API
├── ai-engine/            # Python / FastAPI 3D generation models
├── supabase/
│   └── migrations/       # Database schema migrations
├── .env.example          # Template for environment variables
├── .gitignore
├── start.sh              # Helper script to start the project
└── README.md
```

| Directory | Purpose |
| --- | --- |
| `client/` | Landing page, auth screens, studio dashboard, model viewer |
| `server/` | API routes, request handling, integration with Supabase and the AI engine |
| `ai-engine/` | Models and FastAPI service that perform 3D generation |
| `supabase/migrations/` | SQL migrations that define the database schema |

---

## Prerequisites

Make sure you have the following installed:

- **Node.js** (LTS recommended) and **npm**
- **Python 3.10+** and **pip**
- **Git**
- A **Supabase** project (free tier is fine)
- *(Optional)* A Google Cloud OAuth client, if you want Google sign-in

---

## Getting Started

### 1. Clone the repository

```bash
git clone https://github.com/Ayman392/3D.ME.git
cd 3D.ME
```

### 2. Configure environment variables

Copy the example file in the **root** and in **`client/`**, then fill in your own keys:

```bash
cp .env.example .env
cp .env.example client/.env
```

See [Environment Variables](#environment-variables) for details.

### 3. Install and run the client

```bash
cd client
npm install
npm run dev
```

The client runs at **http://localhost:3000**.

### 4. Install and run the server

In a second terminal:

```bash
cd server
npm install
npm run dev
```

The server runs at **http://localhost:4000**. Verify it is up:

```
http://localhost:4000/api/health
```

### 5. Start the AI engine

In a third terminal:

```bash
cd ai-engine
python -m venv venv
source venv/bin/activate        # Windows: venv\Scripts\activate
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

> **Note:** The commands above are a typical FastAPI setup. Adjust the entry file, port, and model download steps to match your `ai-engine/` implementation.

### Quick start (optional)

A `start.sh` helper script is included in the repo root. Review it before running:

```bash
chmod +x start.sh
./start.sh
```

---

## Environment Variables

All required variables are listed in [`.env.example`](.env.example). Never commit your real `.env` file.

Typical variables for this stack include:

| Variable | Used by | Description |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Client | Your Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Client | Supabase public (anon) key |
| `SUPABASE_URL` | Server | Your Supabase project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | Server | Supabase service key (keep secret) |
| `AI_ENGINE_URL` | Server | Base URL of the FastAPI service |
| `PORT` | Server | Server port (default `4000`) |

> The names above are illustrative. Always treat `.env.example` as the source of truth.

---

## Running the Services

| Service | Directory | Command | URL |
| --- | --- | --- | --- |
| Client | `client/` | `npm run dev` | http://localhost:3000 |
| Server | `server/` | `npm run dev` | http://localhost:4000 |
| AI Engine | `ai-engine/` | `uvicorn main:app --reload` | http://localhost:8000 |

All three services need to be running for the full generate-and-preview flow to work.

---

## Database (Supabase)

Database schema changes live in `supabase/migrations/`.

To apply them:

1. Install the [Supabase CLI](https://supabase.com/docs/guides/cli).
2. Link your project:
   ```bash
   supabase link --project-ref <your-project-ref>
   ```
3. Push the migrations:
   ```bash
   supabase db push
   ```

Alternatively, paste the SQL files from `supabase/migrations/` into the Supabase SQL editor in order.

### Authentication

Enable these providers in your Supabase dashboard under **Authentication > Providers**:

- **Email** (sign up and log in)
- **Google** (requires a Google OAuth client ID and secret)

---

## Export Formats

| Format | Extension | Best for |
| --- | --- | --- |
| **GLB** | `.glb` | Web, AR/VR, game engines, Blender |
| **STL** | `.stl` | 3D printing |
| **3MF** | `.3mf` | Modern 3D printing with colors and metadata |
| **STEP** | `.step` | CAD software (Fusion 360, SolidWorks, FreeCAD) |

---

## API Reference

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/health` | Health check for the server |

> Add further endpoints here (generation, model listing, export, etc.) as they are finalized.

---

## Development Workflow

The `main` branch is **protected**. Do not push to it directly.

1. Create a feature branch:
   ```bash
   git checkout -b feature/short-description
   ```
2. Make your changes and commit with clear messages.
3. Push the branch and open a **pull request** into `main`.
4. Get the PR reviewed, then merge.

Suggested branch prefixes: `feature/`, `fix/`, `docs/`, `refactor/`.

---

## Troubleshooting

| Problem | Likely cause and fix |
| --- | --- |
| Client cannot reach the server | Confirm the server is running on port 4000 and the API URL in your env file is correct |
| Login or sign-up fails | Check your Supabase URL and keys, and that the Email provider is enabled |
| Google sign-in fails | Verify the OAuth client ID and secret, and that the redirect URL is allowed in Google Cloud and Supabase |
| Generation never finishes | Make sure the AI engine is running and `AI_ENGINE_URL` points to it |
| `npm install` errors | Use a current Node.js LTS version and delete `node_modules` before retrying |

---

## Roadmap

- [ ] Text-to-3D generation
- [ ] Saved model library per user
- [ ] Mesh cleanup and repair before export
- [ ] Model sharing links
- [ ] Deployment guide (Vercel for client, container for server and AI engine)

---

## Team

| Name | Role |
| --- | --- |
| **Ayman Nasir** | UI and backend |
| **Anas** | AI engine / model development |
| **Talha** | AI engine / model development |

---

## License

No license has been specified yet. Add a `LICENSE` file (for example MIT) to define how others may use this project.
