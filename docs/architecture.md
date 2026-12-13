# ReadNext architecture

```text
Reader browser
  └── React + Vite on Vercel (dev preview / production)
       └── HTTPS JSON API
            └── Django REST API (Docker image)
                 ├── Supabase PostgreSQL: one project per environment
                 └── Redis: recommendation cache

Node.js catalogue worker (Docker image)
  └── authenticated import endpoint on Django

GitHub dev/main branches
  ├── CI: frontend build, service checks, Django tests, Docker builds
  ├── Docker Hub: versioned branch images
  ├── Vercel Git deployment: frontend
  └── host deployment hooks: API and worker, once the container host is configured

UptimeRobot: external frontend and API checks
Uptime Kuma: optional self-hosted checks for internal services
```

## Service ownership

- React owns the preference flow, result cards, and the browser-local saved shelf.
- Django owns catalogue persistence, validation, explainable weighted matching, and health checks.
- Node owns the catalogue import job. The sample JSON is a development seed; a real catalogue source must be selected and used under its data terms.
- Supabase PostgreSQL is the managed database in hosted dev/prod environments. Redis caches recommendation responses and can later support a job queue.
