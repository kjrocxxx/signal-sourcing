"""
common/db_client.py

Shared Postgres access used by every raw-signal sourcing script
(reddit_sourcing.py, x_sourcing.py, rss_sourcing.py, and any future
source).

What this does:
- Connects to Postgres using DATABASE_URL.
- Inserts new signal rows into the `signals` table.
- Relies on a UNIQUE constraint on signal_id for dedup: an insert for a
  signal_id that already exists is a no-op (ON CONFLICT DO NOTHING), and
  we report back how many rows were actually new.
- Reads the shared term bank (qualifiers, per-category event terms,
  competitor names, complaint phrases — see common/categorize.py), the
  RSS feed list, and scalar knobs (max items per run) from the
  `term_bank` / `rss_feeds` / `scraper_config` tables, so those are
  editable from the dashboard's /settings page without a code change or
  redeploy.

What this does NOT do:
- No classification, scoring, or enrichment of any kind.
- No ledger file of any kind — the UNIQUE constraint on signal_id IS the
  dedup mechanism now, so source scripts no longer need to track "seen" ids
  themselves. This replaces the old data/*_seen_ids.json ledger pattern.

All the tables this module reads/writes are created by the Next.js app's
Prisma migrations (see web/prisma/schema.prisma) — this module only ever
reads or inserts, it never creates or alters schema.

Config comes from an environment variable so no credentials ever live in
code:
- DATABASE_URL: a standard Postgres connection string (e.g. from Neon).
"""

import os
import uuid

import psycopg2
import psycopg2.extras

INSERT_SQL = """
    INSERT INTO signals (
        id, signal_id, source_type, source_url, raw_text,
        posted_at, fetched_at, extra_json
    )
    VALUES %s
    ON CONFLICT (signal_id) DO NOTHING
    RETURNING signal_id
"""


def _get_connection():
    database_url = os.environ.get("DATABASE_URL")
    if not database_url:
        raise RuntimeError("DATABASE_URL is not set")
    return psycopg2.connect(database_url)


def insert_signal_rows(rows):
    """
    rows: list of dicts, each with keys signal_id, source_type, source_url,
    raw_text, posted_at, fetched_at, extra_json (extra_json already a JSON
    string).

    Returns the number of rows actually inserted (i.e. that were genuinely
    new — duplicates are silently skipped by the ON CONFLICT clause).
    """
    if not rows:
        return 0

    values = [
        (
            str(uuid.uuid4()),
            row["signal_id"],
            row["source_type"],
            row["source_url"],
            row["raw_text"],
            row["posted_at"] or None,
            row["fetched_at"],
            row["extra_json"],
        )
        for row in rows
    ]

    conn = _get_connection()
    try:
        with conn:
            with conn.cursor() as cur:
                inserted = psycopg2.extras.execute_values(
                    cur, INSERT_SQL, values, fetch=True
                )
                return len(inserted)
    finally:
        conn.close()


def get_term_bank():
    """
    The shared categorized term bank (web/prisma/schema.prisma's
    TermBankEntry, kind = QUALIFIER | EVENT | COMPETITOR_NAME |
    COMPLAINT_PHRASE), editable from the dashboard's /settings page.

    Returns:
        {
            "qualifiers": [str, ...],
            "events": {"FUNDING_ROUND": [str, ...], "PRODUCT_LAUNCH": [...], ...},
            "competitors": [str, ...],
            "complaints": [str, ...],
        }

    Any list/sub-list can come back empty (not an error) if nothing is
    configured — common.categorize.categorize() treats that as "match
    nothing" for the relevant rule, not a crash.
    """
    conn = _get_connection()
    try:
        with conn.cursor() as cur:
            cur.execute("SELECT kind, category, value FROM term_bank ORDER BY value")
            rows = cur.fetchall()
    finally:
        conn.close()

    term_bank = {"qualifiers": [], "events": {}, "competitors": [], "complaints": []}
    for kind, category, value in rows:
        if kind == "QUALIFIER":
            term_bank["qualifiers"].append(value)
        elif kind == "EVENT":
            term_bank["events"].setdefault(category, []).append(value)
        elif kind == "COMPETITOR_NAME":
            term_bank["competitors"].append(value)
        elif kind == "COMPLAINT_PHRASE":
            term_bank["complaints"].append(value)
    return term_bank


def get_rss_feeds():
    """Returns {feed_name: feed_url}, editable from /settings."""
    conn = _get_connection()
    try:
        with conn.cursor() as cur:
            cur.execute("SELECT name, url FROM rss_feeds ORDER BY name")
            return {row[0]: row[1] for row in cur.fetchall()}
    finally:
        conn.close()


def get_scraper_config():
    """
    Scalar scraper knobs that aren't a list of terms/feeds:
    - reddit_max_posts: TOTAL cap across one whole Reddit actor run (all
      search terms combined) — that's how harshmaur/reddit-scraper-pro's
      maxPostsCount actually works, not a per-query limit.
    - x_max_items: cap on tweets returned per X actor run.
    - search_from / search_to: optional absolute override for the search
      time window (both None by default — see common/time_window.py's
      resolve_window(), which turns this into a rolling last-24-hours
      window when unset).

    Falls back to sane defaults if the singleton row is somehow missing
    (it's created by web/prisma/seed-search-config.ts, but don't hard-crash
    if it isn't there yet).
    """
    conn = _get_connection()
    try:
        with conn.cursor() as cur:
            cur.execute(
                "SELECT reddit_max_posts, x_max_items, search_from, search_to "
                "FROM scraper_config WHERE id = 'singleton'"
            )
            row = cur.fetchone()
            return {
                "reddit_max_posts": row[0] if row else 50,
                "x_max_items": row[1] if row else 50,
                "search_from": row[2] if row else None,
                "search_to": row[3] if row else None,
            }
    finally:
        conn.close()
