"""
rss_sourcing.py

Polls a fixed list of press RSS feeds for articles relevant to the company's
voice/TTS API product (funding rounds, product launches, anything voice- or
speech-AI-related), and inserts new ones into the `signals` table in
Postgres. Categorized against the shared term bank (see
common/categorize.py) into funding_round, product_launch, hiring_surge,
build_in_public, and competitor_complaint — this is a cheap keyword hint
for a future classification step, not classification itself.

What this does:
- Reads the feed list from Postgres (rss_feeds), the shared term bank
  (term_bank), and the search time window (scraper_config) — editable
  from the dashboard's /settings page, not hardcoded here. The time window
  defaults to a rolling last 24 hours (common/time_window.py) unless an
  explicit from/to override is set.
- Fetches each configured feed.
- Categorizes each entry's title+summary against the full term bank (no
  actor/search-term-count constraint here, unlike reddit_sourcing.py and
  x_sourcing.py — RSS fetches whole feeds locally, so every category's
  full event/competitor/complaint list is checked directly, no cost
  tradeoff to worry about).
- Drops entries outside the time window, or that don't match any category
  — categorize() returning [] means "not relevant enough to keep", not
  "keep but untagged".
- Inserts matching rows into Postgres; a UNIQUE constraint on signal_id
  silently skips entries already in the table, so no separate ledger file
  is needed.

What this does NOT do:
- No classification, scoring, enrichment, or company/domain resolution.
  matched_category is a keyword hint, not classification.

VERIFIED LIVE (2026-09-15): run for real via GitHub Actions against the
real Neon database. techcrunch_ai, crunchbase_news, and prnewswire_tech all
fetch correctly. venturebeat_ai was dropped after confirming it returns
HTTP 429 to this feed's requests regardless of User-Agent — a persistent
block, not a code issue. That run used the old flat VOICE_TERMS keyword
list, not yet re-verified against the new categorized term bank
(2026-09-22) — the stricter "qualifier AND event" / "competitor AND
complaint" logic may match fewer entries than the old flat OR-of-keywords
approach did, which is the intent (less noise), but worth watching after
a few real runs.
"""

import hashlib
import json
from datetime import datetime, timezone

import feedparser

from common.categorize import categorize
from common.db_client import get_rss_feeds, get_scraper_config, get_term_bank, insert_signal_rows
from common.time_window import in_window, resolve_window

# ---------------------------------------------------------------------------
# NOTE: venturebeat_ai was previously dropped from the feed list after
# confirming it returns HTTP 429 regardless of User-Agent — a persistent
# block, not a code issue. The feed list now lives in Postgres (rss_feeds
# table, editable from /settings) — don't re-add it there without checking
# whether that block has lifted.
# ---------------------------------------------------------------------------

# ---------------------------------------------------------------------------
# Fetch + shape
# ---------------------------------------------------------------------------

def entry_id(feed_name, entry):
    raw = entry.get("id") or entry.get("link", "")
    return hashlib.sha256(f"{feed_name}:{raw}".encode()).hexdigest()[:16]


def parse_posted_at(entry):
    if entry.get("published_parsed"):
        return datetime(*entry["published_parsed"][:6], tzinfo=timezone.utc).isoformat()
    return entry.get("published", "")


def shape_row(feed_name, entry, signal_id, matched_categories):
    extra = {
        "feed": feed_name,
        "author": entry.get("author", ""),
        "matched_category": ",".join(matched_categories),
    }
    return {
        "signal_id": f"rss_{signal_id}",
        "source_type": "press_rss",
        "source_url": entry.get("link", ""),
        "raw_text": f"{entry.get('title', '')}\n\n{entry.get('summary', '')}".strip(),
        "posted_at": parse_posted_at(entry),
        "fetched_at": datetime.now(timezone.utc).isoformat(),
        "extra_json": json.dumps(extra),
    }


# ---------------------------------------------------------------------------
# Main
# ---------------------------------------------------------------------------

def main():
    feeds = get_rss_feeds()
    term_bank = get_term_bank()
    from_dt, to_dt = resolve_window(get_scraper_config())

    if not feeds:
        print("No RSS feeds configured (see /settings) — nothing to do.")
        return

    rows = []

    for feed_name, feed_url in feeds.items():
        parsed = feedparser.parse(feed_url)
        if parsed.bozo:
            print(
                f"Warning: '{feed_name}' ({feed_url}) may have failed to parse: "
                f"{parsed.bozo_exception}"
            )

        for entry in parsed.entries:
            if not in_window(parse_posted_at(entry), from_dt, to_dt):
                continue

            text = f"{entry.get('title', '')} {entry.get('summary', '')}"
            matched_categories = categorize(text, term_bank)
            if not matched_categories:
                continue
            rows.append(shape_row(feed_name, entry, entry_id(feed_name, entry), matched_categories))

    inserted_count = insert_signal_rows(rows)
    print(
        f"[{from_dt.isoformat()}, {to_dt.isoformat()}]: {len(rows)} RSS entr(y/ies) "
        f"matched a category, inserted {inserted_count} new signal(s)."
    )


if __name__ == "__main__":
    main()
