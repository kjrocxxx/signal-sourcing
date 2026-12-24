"""
common/categorize.py

Shared category-matching logic used by every sourcing script
(reddit_sourcing.py, x_sourcing.py, rss_sourcing.py). One place to tune
matching rules instead of three copies drifting apart.

Rules (see web/prisma/seed-search-config.ts for where the term bank comes
from, and CLAUDE.md for the design rationale):
- funding_round, product_launch, hiring_surge, build_in_public: match
  requires >=1 qualifier term AND >=1 of that category's event term, both
  present in the given text.
- competitor_complaint: match requires >=1 competitor name AND >=1
  complaint phrase — no qualifier needed, the competitor name already
  establishes relevance.
- An item can match more than one category; categorize() returns all of
  them. An empty list means "drop this item", not "keep it uncategorized"
  — sourcing scripts should skip inserting anything categorize() returns
  nothing for.

This is a cheap keyword hint for whoever builds the classification step
later, not classification itself — sourcing scripts don't infer
signal_type, they just record which category's keywords matched.
"""


def _contains_any(text_lower, terms):
    return any(term.lower() in text_lower for term in terms)


def categorize(text, term_bank):
    """
    text: raw text to check (e.g. title + body, or title + summary).
    term_bank: dict as returned by common.db_client.get_term_bank():
        {
            "qualifiers": [...],
            "events": {"FUNDING_ROUND": [...], "PRODUCT_LAUNCH": [...], ...},
            "competitors": [...],
            "complaints": [...],
        }

    Returns a list of matched category strings (lowercase, e.g.
    "funding_round"), possibly empty, possibly more than one.
    """
    text_lower = (text or "").lower()
    matched = []

    has_qualifier = _contains_any(text_lower, term_bank["qualifiers"])
    if has_qualifier:
        for category, event_terms in term_bank["events"].items():
            if _contains_any(text_lower, event_terms):
                matched.append(category.lower())

    has_competitor = _contains_any(text_lower, term_bank["competitors"])
    has_complaint = _contains_any(text_lower, term_bank["complaints"])
    if has_competitor and has_complaint:
        matched.append("competitor_complaint")

    return matched
