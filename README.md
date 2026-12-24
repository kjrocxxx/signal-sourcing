# Signal-based outbound engine

Finds companies with a reason to buy now.

**Tools:** Murf.ai. Python, Apify, Postgres, Next.js, GitHub Actions, Crunchbase

## The problem

Inbound scoring only sees companies that have already shown up. Companies launching a voice product, raising money or complaining about a competitor were being missed.

## What I built

- **Signal sourcing.** Daily collection from Reddit, X and press feeds, covering launches, funding, build-in-public posts and competitor complaints.
- **Review dashboard.** A login-protected web app to filter, search and dismiss signals, with trends and editable search terms.
- **No duplicates.** The database rejects a signal it has already stored.
- **Company discovery.** A resumable Crunchbase pipeline, built on an open-source scraper, that scores each company and states why it qualified.

The discovery step builds on the open-source [omkarcloud Crunchbase Scraper](https://github.com/omkarcloud/crunchbase-scraper) (MIT licence).

## How it runs

![Flow](images/signals-flow.png)

## What it looks like

![Sample screen](images/signals-screen.png)

## What it gives the team

- New signals in one place each day.
- Search terms change without a redeploy.
- A ranked prospect list with a readable reason on every company.

## What is in this repository

The signal sourcing scripts (`scraper/`) and the review dashboard (`web/`). Copy `web/.env.example` to `web/.env`, set the values, run `npx prisma migrate deploy`, then `npm run dev`. The scheduled jobs are in `.github/workflows/`. The Crunchbase discovery step is not included.

Screens use made-up sample data.
