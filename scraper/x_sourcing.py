"""
x_sourcing.py

Pulls X (Twitter) posts relevant to the company's voice/TTS API product via the
Apify actor xquik/x-tweet-scraper, and inserts new ones into the `signals`
table in Postgres. Categorized against the shared term bank (see
common/categorize.py) into funding_round, product_launch, hiring_surge,
build_in_public, and competitor_complaint — this is a cheap keyword hint
for a future classification step, not classification itself.

What this does:
- Reads the shared term bank, the max-items-per-run limit, and the search
  time window from Postgres (term_bank, and scraper_config) — editable
  from the dashboard's /settings page, not hardcoded here. The time window
  defaults to a rolling last 24 hours (common/time_window.py) unless an
  explicit from/to override is set. Sent to the actor as real `since`/
  `until` fields (verified from this actor's real input schema — it
  supports second-precision date filtering, not just Reddit's coarse
  date-only granularity), so this actor enforces the window itself in
  addition to the local check main() also does.
- Searches X (one actor call) using ONLY the qualifier terms + competitor
  names (not event/complaint terms — same reasoning as reddit_sourcing.py:
  those are too generic to search with directly, and keeping the search
  term count low matters for cost even though this actor's per-result
  price is much lower than Reddit's).
- Categorizes every returned tweet's text against the full term bank
  (categorize() checks ALL categories regardless of which search term
  found the tweet).
- Drops tweets that don't match any category — categorize() returning []
  means "not relevant enough to keep", not "keep but untagged".
- Inserts matching rows into Postgres; a UNIQUE constraint on signal_id
  silently skips tweets already in the table, so no separate ledger file
  is needed.

What this does NOT do:
- No classification, scoring, routing, or enrichment. matched_category is
  a keyword hint, not classification.

VERIFIED LIVE (2026-09-21, before the term-bank rework): run for real
against Apify with a real token — fetched 50 real tweets, all correctly
shaped and inserted into Postgres. Confirmed real: `createdAt` is exactly
the classic Twitter format ("Wed Sep 16 04:27:58 +0000 2026"), parsed
correctly by parse_created_at() below. Confirmed there is NO per-item
field naming which search term matched (checked all 58 real output
fields) — matched_category below comes only from local categorize(), not
from any actor-provided field. NOT yet re-verified live since the
term-bank restructuring on 2026-09-22 — the actor call shape (searchTerms
is now qualifiers+competitors instead of a small fixed query list) is new.

One real bug found and fixed by the 2026-09-21 run: apify-client's actual
latest release is 3.x (not the 1.12.2 that `pip index versions`
misleadingly showed as "latest" — a caching issue on PyPI's index
endpoint, not this package's fault), and 3.x changed ActorClient.call() to
return a typed Run object instead of a plain dict, breaking
`run["defaultDatasetId"]`. requirements.txt now pins `apify-client<2.0.0`
— don't remove that pin without re-verifying dict-style access still
works against whatever version you'd upgrade to.
"""

import json
import os
import sys
from datetime import datetime, timezone
from email.utils import parsedate_to_datetime

from apify_client import ApifyClient

from common.categorize import categorize
from common.db_client import get_scraper_config, get_term_bank, insert_signal_rows
from common.time_window import in_window, resolve_window

# ---------------------------------------------------------------------------
# Config
# ---------------------------------------------------------------------------

APIFY_ACTOR_ID = "xquik/x-tweet-scraper"

# The actor's real input schema (fetched from Apify's build metadata, not
# guessed) expects this exact format for since/until.
_ACTOR_DATE_FORMAT = "%Y-%m-%d_%H:%M:%S_UTC"


# ---------------------------------------------------------------------------
# Fetch + shape
# ---------------------------------------------------------------------------

def fetch_tweets(client, search_queries, max_items, from_dt, to_dt):
    run_input = {
        "searchTerms": search_queries,
        "maxItems": max_items,
        "queryType": "Latest",
        "lang": "en",
        "outputPreset": "flat",
        "since": from_dt.strftime(_ACTOR_DATE_FORMAT),
        "until": to_dt.strftime(_ACTOR_DATE_FORMAT),
    }
    run = client.actor(APIFY_ACTOR_ID).call(run_input=run_input)
    dataset_id = run["defaultDatasetId"]
    return list(client.dataset(dataset_id).iterate_items())


def parse_created_at(value):
    if not value:
        return ""
    try:
        return parsedate_to_datetime(value).astimezone(timezone.utc).isoformat()
    except (TypeError, ValueError):
        # Not the classic Twitter format — assume it's already a
        # Postgres-parseable string (e.g. ISO-8601) and pass it through.
        return value


def shape_row(item, matched_categories):
    extra = {
        "author": item.get("authorUsername"),
        "likes": item.get("likeCount"),
        "retweets": item.get("retweetCount"),
        "replies": item.get("replyCount"),
        "matched_category": ",".join(matched_categories),
    }

    return {
        "signal_id": f"x_{item.get('id')}",
        "source_type": "x",
        "source_url": item.get("tweetUrl") or item.get("url", ""),
        "raw_text": item.get("text", ""),
        "posted_at": parse_created_at(item.get("createdAt")),
        "fetched_at": datetime.now(timezone.utc).isoformat(),
        "extra_json": json.dumps(extra),
    }


# ---------------------------------------------------------------------------
# Main
# ---------------------------------------------------------------------------

def main():
    apify_token = os.environ.get("APIFY_TOKEN")
    if not apify_token:
        print("APIFY_TOKEN is not set", file=sys.stderr)
        sys.exit(1)

    term_bank = get_term_bank()
    search_queries = term_bank["qualifiers"] + term_bank["competitors"]
    if not search_queries:
        print("No qualifier/competitor terms configured (see /settings) — nothing to do.")
        return

    scraper_config = get_scraper_config()
    max_items = scraper_config["x_max_items"]
    from_dt, to_dt = resolve_window(scraper_config)

    client = ApifyClient(apify_token)
    tweets = fetch_tweets(client, search_queries, max_items, from_dt, to_dt)

    rows = []
    seen_in_run = set()
    for tweet in tweets:
        tweet_id = tweet.get("id")
        if not tweet_id or tweet_id in seen_in_run:
            continue
        seen_in_run.add(tweet_id)

        # Belt and suspenders: the actor already enforces since/until, but
        # re-check locally in case a future actor version stops doing so.
        if not in_window(parse_created_at(tweet.get("createdAt")), from_dt, to_dt):
            continue

        matched_categories = categorize(tweet.get("text", ""), term_bank)
        if not matched_categories:
            continue

        rows.append(shape_row(tweet, matched_categories))

    inserted_count = insert_signal_rows(rows)
    print(
        f"Fetched {len(tweets)} tweet(s) in [{from_dt.isoformat()}, {to_dt.isoformat()}], "
        f"{len(rows)} matched a category, inserted {inserted_count} new signal(s)."
    )


if __name__ == "__main__":
    main()
