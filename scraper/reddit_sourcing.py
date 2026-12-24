"""
reddit_sourcing.py

Pulls Reddit posts relevant to the company's voice/TTS API product via the Apify
actor harshmaur/reddit-scraper-pro, and inserts new ones into the `signals`
table in Postgres. Categorized against the shared term bank (see
common/categorize.py) into funding_round, product_launch, hiring_surge,
build_in_public, and competitor_complaint — this is a cheap keyword hint
for a future classification step, not classification itself.

What this does:
- Reads the shared term bank, the max-posts-per-run limit, and the search
  time window from Postgres (term_bank, and scraper_config) — editable
  from the dashboard's /settings page, not hardcoded here. The time window
  defaults to a rolling last 24 hours (common/time_window.py) unless an
  explicit from/to override is set.
- Searches Reddit (one actor call) using ONLY the qualifier terms +
  competitor names (not event/complaint terms — those are too generic to
  search Reddit with directly, e.g. searching "too expensive" alone would
  return mostly unrelated noise). This keeps the search-term count low
  (~32 on the current term bank) — the free Apify tier only processes the
  first 40 search terms per run, and each result costs money, so fewer,
  more relevant search terms directly controls both correctness and cost.
- Categorizes every returned post's title+body against the full term bank
  (categorize() checks ALL categories regardless of which search term
  found the post — a post found via a competitor-name search could still
  independently satisfy a funding_round match, for example).
- Drops posts that don't match any category — categorize() returning []
  means "not relevant enough to keep", not "keep but untagged".
- Inserts matching rows into Postgres; a UNIQUE constraint on signal_id
  silently skips posts already in the table, so no separate ledger file is
  needed.

What this does NOT do:
- No classification (signal type, confidence, product relevance, which
  competitor was named) — matched_category is a keyword hint, not this.
  The real classification step reads back from the `signals` table
  separately, not built yet.
- No scoring, routing, or enrichment (company domain, decision-maker).

REVERTED BACK TO APIFY (2026-09-23): this script was migrated to Reddit's
own free RSS feeds on 2026-09-22 (see git history / CLAUDE.md for that
whole story — crowding fix, pagination fix, the 429-vs-empty-feed bug) to
get off Apify's per-result billing after a real cost incident. Reverted
back to this Apify version the very next day once budget for Apify usage
was formally approved — RSS's real trade-offs (no upvotes/comments, only
each subreddit's own recent posts rather than a true keyword search
across Reddit) were no longer a forced trade-off once cost stopped being
the constraint. The RSS version is still in git history
(commits 643f566..94bbb3a) if this ever needs revisiting — don't rebuild
it from scratch, check there first.

VERIFIED LIVE (2026-09-21, before the term-bank rework): run for real
against Apify with a real token. All assumed output field names checked
out (title, body, postUrl, communityName, score, commentsCount,
authorName, createdAt, parsedId, searchTerm all present on real posts) —
full pipeline confirmed working, 427 real posts shaped and inserted into
Postgres correctly. NOT yet re-verified live since the term-bank
restructuring on 2026-09-22 — the actor call shape (searchTerms is now
qualifiers+competitors instead of free-text queries) is new.

⚠️ maxPostsCount was NOT respected as a hard total cap in that live run:
with reddit_max_posts=50 configured, it returned 427 posts across 10
loose search terms (~43/term) — Apify's own "Crawl finished Successfully"
message gave no indication of hitting or ignoring the limit. Cost impact:
this actor bills per result, so a run can cost meaningfully more than
max_posts × price implies — don't assume the configured cap bounds spend
until this is understood better. The categorized-search-term change here
(narrower, more specific searches) should reduce raw result volume
somewhat, but hasn't been re-measured against a real run yet.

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

from apify_client import ApifyClient

from common.categorize import categorize
from common.db_client import get_scraper_config, get_term_bank, insert_signal_rows
from common.time_window import in_window, resolve_window

# ---------------------------------------------------------------------------
# Config
# ---------------------------------------------------------------------------

APIFY_ACTOR_ID = "harshmaur/reddit-scraper-pro"


# ---------------------------------------------------------------------------
# Fetch + shape
# ---------------------------------------------------------------------------

def fetch_posts(client, search_queries, max_posts, from_dt, to_dt):
    """
    One actor call with all search queries at once. searchPosts=True and
    searchComments/searchCommunities=False so the run should only return
    dataType == "post" items, but we filter defensively anyway since the
    actor's docs say a run can return multiple shapes.

    postedAfter/postedBefore only take date granularity (YYYY-MM-DD, not
    time-of-day — confirmed from the actor's real input schema), so this
    is a coarse pre-filter to cut cost; main() re-checks the exact
    from_dt/to_dt window locally afterward for real precision.
    """
    run_input = {
        "searchTerms": search_queries,
        "searchPosts": True,
        "searchComments": False,
        "searchCommunities": False,
        "searchSort": "new",
        "postedAfter": from_dt.strftime("%Y-%m-%d"),
        "postedBefore": to_dt.strftime("%Y-%m-%d"),
        "fastMode": True,
        "crawlCommentsPerPost": False,
        "includeNSFW": False,
        "maxPostsCount": max_posts,
        "proxy": {"useApifyProxy": True, "apifyProxyGroups": ["RESIDENTIAL"]},
    }
    run = client.actor(APIFY_ACTOR_ID).call(run_input=run_input)
    dataset_id = run["defaultDatasetId"]
    return [
        item
        for item in client.dataset(dataset_id).iterate_items()
        if item.get("dataType") == "post"
    ]


def shape_row(item, matched_categories):
    title = item.get("title", "")
    body = item.get("body") or ""
    raw_text = f"{title}\n\n{body}".strip()

    # parsedId strips Reddit's "t3_" type prefix from id; fall back to
    # stripping it ourselves if parsedId is somehow absent.
    post_id = item.get("parsedId")
    if not post_id:
        raw_id = item.get("id", "")
        post_id = raw_id.split("_", 1)[-1] if raw_id else None

    extra = {
        "subreddit": item.get("communityName"),
        "upvotes": item.get("score") or item.get("upVotes"),
        "num_comments": item.get("commentsCount"),
        "author": item.get("authorName"),
        "matched_query": item.get("searchTerm"),
        "matched_category": ",".join(matched_categories),
    }

    return {
        "signal_id": f"reddit_{post_id}",
        "source_type": "reddit",
        "source_url": item.get("postUrl", ""),
        "raw_text": raw_text,
        "posted_at": item.get("createdAt", ""),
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
    max_posts = scraper_config["reddit_max_posts"]
    from_dt, to_dt = resolve_window(scraper_config)

    client = ApifyClient(apify_token)
    posts = fetch_posts(client, search_queries, max_posts, from_dt, to_dt)

    rows = []
    seen_in_run = set()
    for post in posts:
        post_id = post.get("parsedId") or post.get("id")
        if not post_id or post_id in seen_in_run:
            continue
        seen_in_run.add(post_id)

        if not in_window(post.get("createdAt"), from_dt, to_dt):
            continue

        text = f"{post.get('title', '')}\n\n{post.get('body') or ''}"
        matched_categories = categorize(text, term_bank)
        if not matched_categories:
            continue

        rows.append(shape_row(post, matched_categories))

    inserted_count = insert_signal_rows(rows)
    print(
        f"Fetched {len(posts)} Reddit post(s) in [{from_dt.isoformat()}, {to_dt.isoformat()}], "
        f"{len(rows)} matched a category, inserted {inserted_count} new signal(s)."
    )


if __name__ == "__main__":
    main()
