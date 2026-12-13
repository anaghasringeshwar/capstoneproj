# ReadNext — System Requirements Specification

**Draft v0.2 — 13 December 2026**

## 1. Purpose and scope

ReadNext recommends books based on a reader’s current mood and preferences, including pace, reading length, themes, and topics to avoid. It presents ranked recommendations with a short explanation for each match. This document defines the initial learning and portfolio release and the required development and deployment workflow.

The MVP uses transparent preference scoring over a curated sample catalogue. It does not claim to use machine learning. The saved shelf is browser-local in the initial slice; user accounts and cross-device synchronization are planned follow-up features.

## 2. Users

- **Reader:** submits preferences, reviews recommendations, and saves books for later.
- **Maintainer:** imports catalogue records, configures environments, deploys images, and monitors availability.

## 3. Functional requirements

| ID | Requirement | Acceptance condition |
| --- | --- | --- |
| FR-01 | Collect mood, pacing, reading length, preferred themes, and optional exclusions. | A reader can submit any combination of preferences. |
| FR-02 | Rank eligible books with weighted preference scoring. | Results are ordered by match score, with stable title-based tie-breaking. |
| FR-03 | Explain the fit of each recommendation. | Each result states at least one matching mood, theme, pace, or length. |
| FR-04 | Exclude books tagged with a selected avoided topic. | Excluded titles do not appear in the response. |
| FR-05 | Show book title, author, description, pace, and length. | Missing optional metadata does not break a result card. |
| FR-06 | Save or remove a book from the reader’s shelf. | The browser shelf persists between page visits on the same device. |
| FR-07 | Import catalogue records through the Node.js service. | Import is token-protected, validates records, and safely updates duplicate external IDs. |
| FR-08 | Expose health endpoints for API and catalogue services. | Health endpoints return status without exposing credentials. |

## 4. Non-functional requirements

- The interface is responsive and usable on mobile and desktop.
- The API targets a response time under two seconds for a catalogue of 10,000 books under normal load; measure before optimization.
- Inputs are validated. Deployed traffic uses HTTPS. Secrets are held in deployment settings, not source control.
- Development and production use different Supabase projects and credentials.
- Redis is reachable only by trusted application services.
- Local setup and deployment steps are documented in the repository.

## 5. Technology responsibilities

| Component | Responsibility |
| --- | --- |
| React + Vite | Preference experience, recommendations, and local saved shelf; hosted on Vercel. |
| Django + Python REST API | Catalogue records, input validation, recommendation scoring, API health. |
| Node.js service | Catalogue import and normalization. |
| Supabase PostgreSQL | Separate dev and production persistence. |
| Redis | Recommendation response cache; future queue support. |
| Docker Compose | Local frontend, API, catalogue worker, PostgreSQL, and Redis. |
| Docker Hub | Branch-tagged API, worker, and web images. |
| UptimeRobot / Uptime Kuma | External public URL monitoring and optional self-hosted internal checks. |
| WSL 2 + Docker Desktop | Local Windows development environment. |

## 6. Data model

**Book:** external ID, title, author, description, optional cover URL and page count, mood tags, pace, length bucket, themes, content notes, active state, and update time.

The MVP stores the saved shelf in browser local storage. A later account feature should associate saved books and preference profiles with an authenticated user and provide deletion controls.

## 7. Recommendation behavior

Mood matches add four points, each selected theme match adds three, and matching pace and length add two each. A book matching an excluded theme or content note is removed. The API returns the ranked results and the strongest match reasons. The scoring weights should be adjusted only with feedback or documented product decisions.

## 8. CI/CD and deployment

1. `dev` is the working branch; `main` contains production-ready releases.
2. Pull requests and branch pushes run frontend builds, Node checks, Django checks/tests, and Docker builds.
3. Pushes to `dev` and `main` publish branch-tagged application images to Docker Hub when credentials are configured.
4. Vercel deploys the React frontend from `frontend`; `dev` uses Preview and `main` is the Production Branch.
5. Docker host deployment hooks trigger API and worker deployments for the corresponding branch when configured.
6. Each environment has its own Supabase project, secret key, database connection, Redis URL, CORS origins, and import token.
7. UptimeRobot checks stable frontend and API URLs. Uptime Kuma may monitor private services from a protected host.

## 9. Out of scope for MVP

Public reviews, purchases, machine-learning recommendations, unauthorized catalogue scraping, and mobile applications.

## 10. Remaining setup decisions

- Confirm which Vercel project/domain is production and set `frontend` as its root directory.
- Choose Docker-compatible hosts for the API and worker in development and production.
- Create separate Supabase projects and add environment credentials.
- Create a Docker Hub access token and GitHub Actions secrets.
- Select a permitted long-term book catalogue source.
- Configure UptimeRobot contacts and decide where Uptime Kuma will run.
