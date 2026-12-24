"""
common/time_window.py

Shared search time-window resolution, used identically by all three
sourcing scripts. Defaults to a rolling last-24-hours window (computed
fresh at each run, not a fixed historical range that would go stale) —
editable from the dashboard's /settings page as an explicit from/to
override.
"""

from datetime import datetime, timedelta, timezone

DEFAULT_WINDOW = timedelta(hours=24)


def _parse(value):
    if not value:
        return None
    if isinstance(value, datetime):
        return value if value.tzinfo else value.replace(tzinfo=timezone.utc)
    return datetime.fromisoformat(str(value).replace("Z", "+00:00"))


def resolve_window(config):
    """
    config: dict with optional "search_from"/"search_to" keys (ISO string,
    datetime, or None) from common.db_client.get_scraper_config().

    Returns (from_dt, to_dt) as real, timezone-aware datetimes. Both
    default independently: an unset "to" defaults to now, an unset "from"
    defaults to 24 hours before whichever "to" ends up being.
    """
    to_dt = _parse(config.get("search_to")) or datetime.now(timezone.utc)
    from_dt = _parse(config.get("search_from")) or (to_dt - DEFAULT_WINDOW)
    return from_dt, to_dt


def in_window(dt, from_dt, to_dt):
    """
    dt: a datetime, ISO string, or None to check against [from_dt, to_dt].
    An unparseable/missing dt is kept, not dropped — we'd rather show an
    item with an unknown date than silently lose it to a filtering bug.
    """
    parsed = _parse(dt) if not isinstance(dt, datetime) else dt
    if parsed is None:
        return True
    return from_dt <= parsed <= to_dt
