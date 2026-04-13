# MVUY — Next.js + Sanity

Next.js (App Router) with an embedded Sanity Studio at `/studio`, using project `66nkfmf4` and dataset `production`.

## Prerequisites

- Node.js 18.17 or newer (20 LTS recommended)

## Run locally

1. Install dependencies:

   ```bash
   npm install
   ```

2. Optional: copy environment variables (defaults match this repo):

   ```bash
   cp .env.example .env.local
   ```

3. Start the dev server (site + embedded Studio on one process):

   ```bash
   npm run dev
   ```

4. Open [http://localhost:3000](http://localhost:3000) for the site and [http://localhost:3000/studio](http://localhost:3000/studio) for Sanity Studio. Sign in with your Sanity account when prompted.

## Deploy to Netlify

1. Push this repository to GitHub (or GitLab / Bitbucket).

2. In the [Netlify UI](https://app.netlify.com/), create a new site from the repo.

3. Use these settings:

   - **Build command:** `npm run build`
   - **Publish directory:** leave empty (the Next.js plugin sets this automatically).

4. Add environment variables (Site settings → Environment variables):

   | Name | Value |
   |------|--------|
   | `NEXT_PUBLIC_SANITY_PROJECT_ID` | `66nkfmf4` |
   | `NEXT_PUBLIC_SANITY_DATASET` | `production` |

5. Deploy. After the build finishes, the app is at your Netlify URL; `/studio` loads the embedded Studio the same way as locally.

`netlify.toml` already sets `NODE_VERSION` to 20 and enables `@netlify/plugin-nextjs` so App Router and `/studio` work in production without extra redirects.

The Studio route is a client component so Sanity UI loads in the browser; the home page stays static and revalidates every 60 seconds for fresh GROQ data.

## Project structure

- `app/` — Next.js App Router (`/` home, `/studio` embedded Studio)
- `sanity/schemaTypes/` — Sanity schema (`post`: title, slug, body)
- `sanity.config.ts` — Studio config (`basePath: '/studio'`)
- `sanity/lib/client.ts` — GROQ client for the frontend

## Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Next.js dev server (frontend + Studio) |
| `npm run build` | Production build |
| `npm run start` | Run production build locally |
| `npm run lint` | ESLint |
