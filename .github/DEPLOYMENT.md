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

## Docker Hub and API host

On each push to `dev` or `main`, GitHub Actions publishes `readnext-api`, `readnext-catalogue`, and `readnext-web` tagged with the branch name. **Recommended beginner-friendly API host: Render.** It can run prebuilt Docker Hub images and supports secret deploy-hook URLs, matching this repository's publish-then-deploy workflow. Set up one Django Web Service and one catalogue Web Service for each environment. Point them to the `dev` image tags in development and the `main` tags in production. Add each service's deploy hook as the matching GitHub Actions secret above. The React Vercel site is deployed by Vercel's Git integration, independently of the API container host.

For a low-traffic class demo, Render's free web services can run the images, but they sleep after 15 minutes without inbound traffic, may restart at any time, and share 750 free instance-hours per workspace each month. UptimeRobot's frequent checks can keep them awake and use that allowance. Paid always-on web services currently start at $7/month per service; four separate API and catalogue services for dev/prod would start around $28/month in compute before any other charges. Check the current pricing before choosing a plan. For a production-like demonstration, use paid always-on instances. Render automatically sets `PORT`; the API image runs migrations before Gunicorn starts.

For each API Web Service, set its image to `docker.io/<your-dockerhub-username>/readnext-api:dev` or `:main`, enable automatic deploys only through the GitHub deploy hook, and configure `DATABASE_URL`, `REDIS_URL`, `DJANGO_SECRET_KEY`, `DJANGO_DEBUG=0`, `DJANGO_ALLOWED_HOSTS`, `CORS_ALLOWED_ORIGINS`, `CATALOG_IMPORT_TOKEN`, `SUPABASE_URL`, and `SUPABASE_ANON_KEY`. For each catalogue Web Service, use `docker.io/<your-dockerhub-username>/readnext-catalogue:dev` or `:main`; set `API_IMPORT_URL` to that environment's API `/api/catalog/import/`, set the same `CATALOG_IMPORT_TOKEN`, and set `SYNC_ON_START=true`. Make Docker Hub repositories public or add a registry credential in Render. Configure the service health paths as `/api/health/` and `/health` respectively.

## Monitoring

Add UptimeRobot checks for the stable public frontend URL and the API `/api/health/` endpoint in both environments. Configure alert contacts in the UptimeRobot dashboard. For a paid always-on service, a five-minute check is reasonable; for a free Render demo, use a less frequent schedule or the monitor may keep the service awake. For local monitoring, start Uptime Kuma with `docker compose --profile monitoring up -d` and add the internal API (`http://api:8000/api/health/`) and Node health (`http://catalogue:8001/health`) as monitors. Kuma is bound to localhost in the compose file; host it on a protected Docker server if you want it to monitor deployed services. Do not expose Redis publicly. Keep checks external to the service being monitored.

## First deployment checklist

1. Confirm Vercel's production project, development preview domain, and `frontend` root directory.
2. Create two Supabase projects and apply the Django migration to each via the first API startup.
3. Choose a Docker host for the API and Node service; configure two environments and deployment hooks.
4. Add Docker Hub and deploy hook secrets in GitHub; configure Vercel environment variables.
5. Push a change to `dev`, confirm CI, Docker Hub tags, Vercel preview, API deployment, and monitoring.
6. Promote with a reviewed pull request to `main`, then verify the production frontend and API before submitting the links and SRS.
