# Imdad Organization

A lightweight Node.js website for the Imdad Organization. The existing project is being developed in-place.

## Current structure

- `server.js` — HTTP server, member login and route dispatch
- `admin.js` — separate administrator setup, login and dashboard
- `db.js` — PostgreSQL storage with a local JSON fallback for development
- `pages.js` — public and member-facing page templates
- `app.css` — responsive styling
- `reader.js` — in-browser PDF reader

## Local setup

1. Install Node.js 18 or newer.
2. Run `npm install`.
3. Set `SESSION_SECRET` to a long random secret.
4. Optionally set `DATABASE_URL` to a PostgreSQL connection string.
5. Run `npm start`.

When PostgreSQL is configured, the database schema is created automatically on startup. Without `DATABASE_URL`, the app uses a local JSON file for development; this is not durable storage on ephemeral hosting.

## First administrator

When no administrator exists, open `/admin`. The app redirects to the one-time setup page. Create the first admin with a UID, name and password of at least eight characters. Once an admin exists, the setup page closes and administrators sign in at `/admin/login`.

Administrators can manage members, books, site copy, writing submissions and marks.

## Deploy on Render

Create a Node web service connected to this repository.

- Build command: `npm install`
- Start command: `npm start`
- Environment variables:
  - `SESSION_SECRET`: long, randomly generated secret
  - `DATABASE_URL`: PostgreSQL connection string (recommended for persistent data)

Do not commit real passwords, session secrets or database credentials to GitHub. Configure them as environment variables in Render.
