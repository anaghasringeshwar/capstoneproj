# ReadNext — System Requirements Specification

**Version 1.0 — 20 December 2026**  
**Project:** ReadNext — mood-based book discovery and reader community  
**Prepared for:** Ethnotech Academy capstone project

## 1. Purpose

ReadNext helps readers find a book that suits their current mood, preferred reading pace, available reading time, themes, and content they wish to avoid. It retrieves book candidates from Google Books when configured, ranks them with transparent application rules, and explains why each result may fit. Readers can also browse book details, save titles, spin a random book wheel, and share comments.

The system is a learning and portfolio project. Its recommendations are preference-based matches, not medical or psychological advice. Google Books is a book catalogue/search source; the application does not search the whole internet. If Google Books is unavailable or unconfigured, the app can fall back to its local sample catalogue.

## 2. Scope and actors

- **Guest reader:** uses the mood matcher, explores book details, spins the random wheel, and keeps a browser-local shelf.
- **Registered reader:** signs in through Supabase Auth, maintains a reader profile and username, syncs their shelf/preferences, and posts or deletes their own book comments.
- **Project maintainer:** manages catalogue imports, environment configuration, deployments, and monitoring.

The profile can include display name, username, age range, gender, and region. Profile fields are optional and are collected for personalization; the current recommendation logic primarily uses reading mood and book preferences. The product should avoid collecting more personal information than the reader chooses to provide.

## 3. Functional requirements

| ID | Requirement | Acceptance condition |
| --- | --- | --- |
| FR-01 | Let readers set a mood, reading pace, available reading time, desired themes, and topics to avoid. | A submitted preference set is sent to the API and used to request recommendations. |
| FR-02 | Find book candidates from Google Books when an API key is configured and use the local catalogue as a fallback. | Candidate results include book metadata; API failure does not prevent fallback results. |
| FR-03 | Rank candidates against reader preferences and return match explanations. | Results are ranked and show human-readable reasons tied to search or matching preferences. |
| FR-04 | Filter out results matching selected avoided topics when those topics are known. | A known excluded topic is not returned as a recommendation. |
| FR-05 | Show book title, author, description, reading length/pace where available, themes, and content notes in a details view. | Selecting a book opens its detail view and optional metadata may be absent without breaking the view. |
| FR-06 | Provide a random book wheel with fresh choices across spins. | Each spin selects a book from the current wheel choices; used choices are replaced/refreshed when available. The result shows title and author. |
| FR-07 | Let guests save and remove books on the local shelf. | Guest shelf persists in the same browser. |
| FR-08 | Let authenticated readers create an account, confirm email as configured, sign in, and sign out. | Auth state is reflected in the interface and protected actions require a valid session. |
| FR-09 | Let authenticated readers set a display name, username, and optional profile fields. | Profile can be saved and shown in the app without exposing the email as the primary display name. |
| FR-10 | Sync signed-in shelf entries and reading preferences through the backend. | A signed-in reader can retrieve their saved items and preferences after signing in again. |
| FR-11 | Let signed-in readers post and delete their own book comments. | Comments appear on the associated book detail view with the author username; a reader cannot delete another reader’s comment. |
| FR-12 | Import and update catalogue records through a protected Node.js catalogue service. | Import requires the configured token, validates input, and handles duplicate external book IDs safely. |
| FR-13 | Expose service health endpoints. | API and catalogue health paths report service availability without disclosing secrets. |

## 4. External interfaces

- **Browser UI:** React single-page application delivered by Vercel or the local Docker frontend.
- **Application API:** Django REST endpoints for recommendations, spin results, book details, reader profile, shelf, preferences, comments, and health.
- **Authentication and hosted data:** Supabase Auth and PostgreSQL. Browser access uses the project’s publishable/anon key; privileged secrets must remain server-side.
- **Book discovery:** Google Books API over HTTPS, when `GOOGLE_BOOKS_API_KEY` is set on the backend.
- **Catalogue import:** Node.js service communicates with the Django import endpoint using a shared import token.

## 5. Non-functional requirements

- Responsive layout for common desktop and mobile browser sizes.
- Validate API inputs and return useful errors without leaking credentials or stack traces.
- Use HTTPS for hosted traffic and keep database passwords, Django secrets, import tokens, and API keys out of source control.
- Keep development and production Supabase projects and credentials separate.
- Make the application usable when optional book-search integration is unavailable by falling back to the local catalogue.
- Keep Redis private to application services and cache recommendation responses where configured.
- Document local setup, deployment configuration, and monitoring steps in the repository.

## 6. System design and technology

| Component | Responsibility |
| --- | --- |
| React + Vite | Matcher, wheel, book details, auth/profile UI, comments, and shelf experience. |
| Django + Python REST API | Book persistence, candidate ranking, API validation, profile/shelf/comment operations, and health endpoint. |
| Google Books API | External book-catalogue candidates; not a general web search engine. |
| Node.js catalogue worker | Imports and normalizes sample or approved catalogue records. |
| Supabase Auth | Account registration, email confirmation, and user sessions. |
| Supabase PostgreSQL | Hosted development and production application data. |
| Redis | Recommendation response cache for the Django API. |
| PostgreSQL Docker service | Local database for Docker Compose development; separate from hosted Supabase. |
| Docker Compose | Runs local frontend, API, catalogue service, PostgreSQL, Redis, and optional Uptime Kuma. |
| GitHub Actions | CI checks and conditional Docker Hub publishing/deploy-hook workflow. |
| Vercel | Frontend preview/development and production deployments. |
| UptimeRobot / Uptime Kuma | Public endpoint checks and optional self-hosted internal checks. |

## 7. Main data entities

- **Book:** external ID, title, authors, description, cover URL, page count, mood/theme tags, pace, length bucket, content notes, source, and update time.
- **Reader profile:** Supabase user ID, display name, username, and optional age range, gender, and region.
- **Reader preference:** user ID, selected mood, pace, reading time/length, themes, and exclusions.
- **Shelf entry:** user ID (or browser-local guest storage), book ID/external ID, and saved time.
- **Book comment:** book, authenticated author, comment body, and creation time.

## 8. Recommendation behavior

The backend builds a search from the selected preferences and can retrieve candidates from Google Books. It then scores candidate metadata against the reader’s mood and chosen themes, pace, and length, filters known exclusions, and returns a ranked set with short match explanations. Search results can vary by query and availability. Google Books may return incomplete metadata, and the local sample catalogue is used if external search is unavailable. This is a transparent rule-based ranking system, not a trained machine-learning model.

The random wheel is separate from the preference matcher. It requests a set of book options and randomly selects one; it refreshes the available choices across spins where candidates are available. It displays the selected title and author and provides actions to open details or save the book.

## 9. Security, privacy, and data handling

- Supabase sessions authenticate reader-specific backend actions.
- Readers can manage their own profile and delete their own comments; authorization is enforced by the API.
- Public browser configuration may contain the Supabase publishable/anon key only. Never place a service-role key or database password in frontend code.
- Store secrets as local ignored environment variables or host/GitHub secret settings.
- Collect profile fields only when a reader chooses to provide them; do not use age, gender, or region for recommendation ranking unless that behavior is explicitly added and documented.
- Comments should be moderated by clear community rules in a future release; current implementation supports reader-submitted comments and owner deletion.

## 10. CI/CD and deployment plan

1. Keep `dev` for ongoing development and `main` for production-ready releases.
2. GitHub Actions runs frontend build, Node checks, Django checks/tests, and Docker image builds.
3. When Docker Hub credentials are configured, GitHub Actions publishes branch-tagged API, catalogue, and web images.
4. Vercel deploys the frontend from the `dev` preview branch and the `main` production branch.
5. API and catalogue Docker services require a Docker-compatible host plus environment variables and deploy hooks before automated hosted deployment is complete.
6. Use separate Supabase projects and credentials for development and production.
7. Configure UptimeRobot against stable public frontend/API URLs. Uptime Kuma can run locally via the Compose monitoring profile or on a protected host.

### Deployment status recorded for this submission

- GitHub repository: `https://github.com/anaghasringeshwar/capstoneproj`.
- The latest Vercel `dev` preview observed during setup is `https://capstoneproj-4jedp8xgp-anagha-62b4.vercel.app/`.
- The current `main` production deployment observed during setup is `https://capstoneproj-oy8z23k7w-anagha-62b4.vercel.app/`; it is an older landing-page deployment and may not include the latest app features.
- A development Supabase project has been created separately from the production project. Hosted API credentials and OAuth/email URL behavior must be checked per environment.
- Local Docker Compose was observed with the API healthy and frontend started after fixing an environment-file line break. Local Docker uses its own PostgreSQL service unless `DATABASE_URL` is intentionally configured to Supabase.
- Docker Hub publishing, hosted API/catalogue deployment, and UptimeRobot checks still require the corresponding account secrets, host URLs, and monitor configuration. Do not describe these as complete until verified in their dashboards.

## 11. Out of scope / known limitations

- Searching every website on the internet or generating bibliographic facts without a catalogue source.
- Machine-learning or AI-generated recommendation claims.
- Purchase, lending, or library availability transactions.
- Recommendation personalization from sensitive profile fields in the current version.
- A complete moderation/reporting workflow for community comments.
- Guaranteed Google Books results: availability and metadata depend on the external service and API configuration.

## 12. Submission references

- Source repository: `https://github.com/anaghasringeshwar/capstoneproj`
- Latest observed dev preview: `https://capstoneproj-4jedp8xgp-anagha-62b4.vercel.app/`
- Observed main production URL (older deployment): `https://capstoneproj-oy8z23k7w-anagha-62b4.vercel.app/`
- Trainer’s submission form: `https://forms.gle/NCNrWNaBC26Xzsbs9`

