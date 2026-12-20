# ReadNext deployment guide

## Branches and automated workflow

- `dev` is for ongoing work. `main` is for production-ready code.
- GitHub Actions runs the frontend build, catalogue checks, Django checks/tests, and Docker image builds on pushes and pull requests.
- Vercel deploys the frontend: `dev` should produce Preview deployments and `main` should be the Production Branch.
- Railway deploys the Django API and Node catalogue service from their Dockerfiles. Configure production to follow `main` and development to follow `dev`; enable automatic deployment after GitHub checks pass.
- Docker Hub publishing remains available in GitHub Actions after adding `DOCKERHUB_USERNAME` and `DOCKERHUB_TOKEN` as repository secrets. Railway builds from the repository and does not require Docker Hub images.

## Railway free setup

Railway Free currently allows one project with up to three services and includes $5/month in resource usage without requiring a payment card. Services sleep while idle; services stop when the usage credit is exhausted. This is suitable for a class demo, not an always-on production service. Check current limits in the dashboard before deploying.

Use these three service slots in one Railway project:

1. **API:** connect this GitHub repository; use the `backend` directory and `backend/Dockerfile`; health check `/api/health/`.
2. **Catalogue:** connect the same repository; use the `catalogue-worker` directory and `catalogue-worker/Dockerfile`; health check `/health`.
3. **Redis:** add Railway's Redis service. Keep it private to the project.

Create a Railway production environment using `main`, then create a development environment from it and set the backend and catalogue services to use `dev`. Each environment needs its own service variables and Supabase project. If environment cloning copies production values, replace them in development before deploying.

## Service variables

Configure the following separately in both environments:

### Django API

- `DATABASE_URL`: that environment's Supabase **Session pooler** URI with SSL enabled. Percent-encode special characters in the password.
- `REDIS_URL`: reference the Railway Redis service's private `REDIS_URL`.
- `DJANGO_SECRET_KEY`: generate a different value for each environment.
- `DJANGO_DEBUG=0`
- `DJANGO_ALLOWED_HOSTS`: the Railway API service hostname, without `https://`.
- `CORS_ALLOWED_ORIGINS`: exact Vercel frontend origin for the environment.
- `CATALOG_IMPORT_TOKEN`: a random environment-specific value, also set on the matching catalogue service.
- `SUPABASE_URL` and `SUPABASE_ANON_KEY`: matching Supabase project URL and publishable/anon key.
- `GOOGLE_BOOKS_API_KEY`: optional backend-only key for live catalogue search.

### Node catalogue service

- `API_IMPORT_URL`: the matching API URL ending in `/api/catalog/import/`.
- `CATALOG_IMPORT_TOKEN`: same token as the API in that environment.
- `SYNC_ON_START=true`

Railway assigns `PORT`; the Dockerfiles use it. The API container runs database migrations before Django starts. Do not put service-role keys, database passwords, or API secrets in GitHub source files.

## Vercel frontend

In Vercel, set these separately for Preview (development) and Production:

- `VITE_API_BASE_URL`: matching Railway API URL ending in `/api`.
- `VITE_SUPABASE_URL`: matching Supabase project URL.
- `VITE_SUPABASE_ANON_KEY`: matching Supabase publishable/anon key.

Add exact Vercel origins to the corresponding API's `CORS_ALLOWED_ORIGINS`. Add localhost and the active Vercel domains to each Supabase project's Auth URL Configuration.

## Docker Hub

To publish images from GitHub Actions, create a Docker Hub access token and add repository secrets `DOCKERHUB_USERNAME` and `DOCKERHUB_TOKEN`. The workflow tags API, catalogue, and web images by branch. Confirm the images appear in Docker Hub after CI succeeds. Keep credentials out of the repository.

## Monitoring

After frontend and API have stable public URLs, add UptimeRobot checks for each environment's frontend and API `/api/health/` path. Avoid frequent polling on free services because checks can keep them awake and consume the monthly credit. Uptime Kuma can run locally with `docker compose --profile monitoring up -d`; it is not a public monitor unless hosted on a protected server.

## Deployment checklist

1. Push project changes to GitHub `dev` and confirm GitHub Actions passes.
2. Create the three Railway services and configure separate dev/prod environments and secrets.
3. Confirm API health, catalogue import, sign-in, recommendations, and shelf sync in dev.
4. Set Vercel Preview API/Supabase values and verify the dev app.
5. Promote reviewed code from `dev` to `main`, verify the production frontend/API, then configure UptimeRobot.
6. Add Docker Hub secrets and confirm CI publishes the required branch-tagged images.
