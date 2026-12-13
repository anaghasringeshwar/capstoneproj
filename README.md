# ReadNext

ReadNext helps readers find a book for the mood they are in. It matches by mood, pace, reading length, themes, and things a reader wants to avoid, then explains why each title fits.

## Stack

- React + Vite frontend
- Django REST API and Python recommendation scoring
- Node.js catalogue import service
- Supabase PostgreSQL for separate development and production data
- Redis for recommendation caching
- Docker Compose for local development and Docker Hub images for delivery
- Vercel for the React development and production sites
- UptimeRobot for public checks; Uptime Kuma can be self-hosted alongside the API

## Start locally

Requirements: Docker Desktop with the WSL 2 engine enabled.

1. Copy `.env.example` to `.env`.
2. Run `docker compose up --build` from the repository root. Add `--profile monitoring` to also start local Uptime Kuma at <http://localhost:3001>.
3. Open the frontend at <http://localhost:5173>.
4. The API is at <http://localhost:8000/api/health/> and the catalogue service at <http://localhost:8001/health>.
5. The catalogue service imports a small sample shelf when it starts. You can trigger another import with `POST http://localhost:8001/sync`.

The compose file uses a local PostgreSQL container for easy offline development. Create two Supabase projects for development and production. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` for the browser, and matching server-side `SUPABASE_URL` and `SUPABASE_ANON_KEY` for Django token verification. Use the development project's values locally and in Vercel Preview; use the production project's values in Vercel Production. Configure the corresponding Supabase `DATABASE_URL` separately on each API host. Never commit `.env`, database passwords, or service-role keys. The anon/publishable key is intended for browser use; database access from Django uses the server-side database connection and the app's API verifies each reader through Supabase Auth.

When enabling accounts, add `http://localhost:5173` and both Vercel site URLs under Supabase Authentication → URL Configuration → Redirect URLs. Email confirmation may be enabled; in that case new users confirm their email before signing in. Guest shelves remain local to the browser; signed-in shelves and reading preferences sync through the API.

## Branch and deployment flow

- `dev` is the working branch. Pull requests and pushes run CI; Vercel should track this branch as the development/preview environment.
- `main` is production. Merge a reviewed `dev` change into `main`; Vercel should track `main` as the production branch.
- GitHub Actions validate the project and build/publish the Django and catalogue Docker images. Add `DOCKERHUB_USERNAME` and `DOCKERHUB_TOKEN` as GitHub Actions secrets to enable publishing.
- The React app deploys on Vercel. The Django API and Node service need a Docker-compatible host; add that host's deploy hook and environment variables before enabling automated container deployment.

## Environment variables

See `.env.example` for the local values and `.github/DEPLOYMENT.md` for the GitHub, Vercel, Supabase, Docker Hub, and monitoring setup checklist. Development and production must use different Supabase credentials and Django secrets.

## Project documents

- `docs/SRS.md` — requirements and acceptance criteria
- `docs/architecture.md` — component and deployment layout
- `docs/DEPLOYMENT.md` — operational setup and monitoring checklist
