# GitHub, Vercel, Supabase, Docker Hub, and monitoring setup

## GitHub branches and workflow

The repository has `main` for production and `dev` for ongoing work. Open feature pull requests into `dev`. CI checks the frontend build, Node service syntax, Django checks and tests, and all three Docker builds. Review and merge `dev` into `main` to promote a release.

Add these GitHub repository secrets before expecting the image publishing workflow to succeed:

- `DOCKERHUB_USERNAME`
- `DOCKERHUB_TOKEN` (a Docker Hub access token, not the account password)
- `DEV_API_DEPLOY_HOOK`
- `DEV_CATALOGUE_DEPLOY_HOOK`
- `PROD_API_DEPLOY_HOOK`
- `PROD_CATALOGUE_DEPLOY_HOOK`

Add the GitHub repository variable `VITE_API_BASE_URL` for the Docker web image. Vercel has separate environment variables and should use the public API base URL for that environment.

## Vercel frontend

Connect the GitHub repository to each Vercel project and set its Root Directory to `frontend`. Set the Production Branch to `main`. Branch pushes to `dev` should create Preview deployments; use a branch-specific preview domain or assign a stable domain in Vercel for a permanent development URL. The provided hash-style deployment URLs identify individual deployments and may change on a later push; confirm which Vercel project/domain is intended for production in Project Settings.

Set `VITE_API_BASE_URL`, `VITE_SUPABASE_URL`, and `VITE_SUPABASE_ANON_KEY` separately in Vercel Preview and Production. Preview uses development Supabase; Production uses production Supabase. Add localhost and both Vercel domains to Supabase Auth's allowed redirect URLs. The anon key is designed to be public; never put a Supabase service-role key in Vercel or frontend code.

## Supabase databases

Create separate Supabase projects for development and production. In each project, configure that environment's API container with its own `DATABASE_URL`, `DJANGO_SECRET_KEY`, `DJANGO_ALLOWED_HOSTS`, `CORS_ALLOWED_ORIGINS`, `REDIS_URL`, and `CATALOG_IMPORT_TOKEN`. Require SSL for Supabase database connections. Do not use the production database URL in local development or commit credentials to Git.

The local Docker Compose setup uses a disposable PostgreSQL container by default. For local integration against Supabase, replace `DATABASE_URL` in an ignored `.env` file with the development project's connection string.

## Render API and catalogue deployment

`render.yaml` defines four Docker Web Services and two Redis-compatible Key Value instances. The `dev` API and catalogue services track `dev`; the production pair track `main`. Render builds each service from its Dockerfile in this repository and deploys after GitHub checks pass. Vercel continues deploying the React frontend independently.

Free Render services are intended for testing and demos, can sleep after inactivity, and have service limits. The Blueprint uses free plans so setup does not intentionally add paid compute; verify current workspace limits and pricing in Render before deployment. Render automatically sets `PORT`; the API image runs migrations before Gunicorn starts.

In Render, create a Blueprint from the GitHub repository and select `render.yaml`. Set the secret prompts separately for dev and prod:

- API `DATABASE_URL`: use that environment's Supabase **Session pooler** URI with SSL enabled. Encode special characters in the database password before inserting it.
- API `SUPABASE_ANON_KEY`: use the matching project's publishable/anon key (the dev project for dev, production project for prod).
- API and catalogue `CATALOG_IMPORT_TOKEN`: use one matching random token per environment; enter the same token in that environment's API and catalogue services.
- API `GOOGLE_BOOKS_API_KEY`: optional; enter the restricted Books API key if live candidate search is wanted.
- The Blueprint generates a different `DJANGO_SECRET_KEY` per API and connects each API to its environment's Render Key Value instance.

If Render chooses a different `onrender.com` subdomain, update the corresponding API `DJANGO_ALLOWED_HOSTS` and catalogue `API_IMPORT_URL` values in Render. After deployment, copy each API URL into the matching Vercel environment's `VITE_API_BASE_URL` with `/api` at the end. Update `CORS_ALLOWED_ORIGINS` with the exact frontend origin for that environment. Health paths are `/api/health/` and `/health`.

## Monitoring

Add UptimeRobot checks for the stable public frontend URL and the API `/api/health/` endpoint in both environments. Configure alert contacts in the UptimeRobot dashboard. For a paid always-on service, a five-minute check is reasonable; for a free Render demo, use a less frequent schedule or the monitor may keep the service awake. For local monitoring, start Uptime Kuma with `docker compose --profile monitoring up -d` and add the internal API (`http://api:8000/api/health/`) and Node health (`http://catalogue:8001/health`) as monitors. Kuma is bound to localhost in the compose file; host it on a protected Docker server if you want it to monitor deployed services. Do not expose Redis publicly. Keep checks external to the service being monitored.

## First deployment checklist

1. Resolve any Render workspace billing suspension before creating services; do not enter credentials in the repository.
2. Create/sync the Render Blueprint from `render.yaml` and enter the separate Supabase connection values and import tokens in Render.
3. Set dev/prod `VITE_API_BASE_URL` and Supabase frontend values in the matching Vercel environments.
4. Push a change to `dev`; confirm GitHub CI, Render API/catalogue health, Vercel preview, sample catalogue import, sign-in, and recommendations.
5. Promote with a reviewed pull request to `main` and verify the production frontend/API and monitoring before submitting final URLs.
