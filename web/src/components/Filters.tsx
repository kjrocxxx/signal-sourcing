import Link from "next/link";

const SOURCE_TYPES = ["reddit", "x", "press_rss"];
const STATUSES = ["NEW", "REVIEWED", "DISMISSED"];

const fieldClass =
  "rounded-lg border border-neutral-200 px-2.5 py-1.5 text-sm text-neutral-700 focus:border-[var(--brand-purple)] focus:outline-none focus:ring-2 focus:ring-[var(--brand-purple-light)]";

export function Filters({
  sourceType,
  status,
  q,
}: {
  sourceType?: string;
  status?: string;
  q?: string;
}) {
  return (
    <form
      method="get"
      className="flex flex-wrap items-end gap-3 rounded-xl border border-neutral-100 bg-white p-4 shadow-sm"
    >
      <div className="flex flex-col gap-1">
        <label className="text-xs font-medium text-neutral-500">Source</label>
        <select name="source_type" defaultValue={sourceType ?? ""} className={fieldClass}>
          <option value="">All sources</option>
          {SOURCE_TYPES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>

      <div className="flex flex-col gap-1">
        <label className="text-xs font-medium text-neutral-500">Status</label>
        <select name="status" defaultValue={status ?? ""} className={fieldClass}>
          <option value="">All statuses</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>

      <div className="flex flex-col gap-1">
        <label className="text-xs font-medium text-neutral-500">Search</label>
        <input
          type="text"
          name="q"
          defaultValue={q ?? ""}
          placeholder="keyword in text or URL…"
          className={`w-56 ${fieldClass}`}
        />
      </div>

      <button
        type="submit"
        className="rounded-lg bg-[var(--brand-purple)] px-4 py-1.5 text-sm font-medium text-white hover:bg-[var(--brand-purple-dark)]"
      >
        Apply
      </button>
      <Link
        href="/"
        className="rounded-lg px-3 py-1.5 text-sm font-medium text-neutral-500 hover:text-neutral-800"
      >
        Clear
      </Link>
    </form>
  );
}
