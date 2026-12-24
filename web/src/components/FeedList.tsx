import { addRssFeed, removeRssFeed } from "@/app/(dashboard)/settings/actions";

export function FeedList({ feeds }: { feeds: { id: string; name: string; url: string }[] }) {
  return (
    <section className="rounded-xl border border-neutral-100 bg-white p-5 shadow-sm">
      <h2 className="text-sm font-semibold text-neutral-900">RSS feeds</h2>
      <p className="mb-3 text-xs text-neutral-500">
        Press feeds polled by rss_sourcing.py. A feed that starts returning HTTP errors
        (blocked, moved, dead) can just be removed here.
      </p>

      <ul className="mb-3 divide-y divide-neutral-50">
        {feeds.map((feed) => (
          <li key={feed.id} className="flex items-center justify-between gap-2 py-2 text-sm">
            <div className="min-w-0">
              <div className="font-medium text-neutral-900">{feed.name}</div>
              <div className="truncate text-xs text-neutral-500">{feed.url}</div>
            </div>
            <form
              action={async () => {
                "use server";
                await removeRssFeed(feed.id);
              }}
            >
              <button
                type="submit"
                className="shrink-0 text-xs font-medium text-neutral-400 hover:underline"
              >
                Remove
              </button>
            </form>
          </li>
        ))}
        {feeds.length === 0 && (
          <li className="py-2 text-xs text-neutral-400">No feeds configured — nothing to poll.</li>
        )}
      </ul>

      <form
        action={async (formData: FormData) => {
          "use server";
          const name = String(formData.get("name") ?? "");
          const url = String(formData.get("url") ?? "");
          await addRssFeed(name, url);
        }}
        className="flex flex-wrap gap-2"
      >
        <input
          type="text"
          name="name"
          required
          placeholder="feed name (e.g. techcrunch_ai)"
          className="w-48 rounded-lg border border-neutral-200 px-2.5 py-1.5 text-sm focus:border-[var(--brand-purple)] focus:outline-none focus:ring-2 focus:ring-[var(--brand-purple-light)]"
        />
        <input
          type="url"
          name="url"
          required
          placeholder="https://…/feed/"
          className="flex-1 min-w-[16rem] rounded-lg border border-neutral-200 px-2.5 py-1.5 text-sm focus:border-[var(--brand-purple)] focus:outline-none focus:ring-2 focus:ring-[var(--brand-purple-light)]"
        />
        <button
          type="submit"
          className="rounded-lg bg-[var(--brand-purple)] px-4 py-1.5 text-sm font-medium text-white hover:bg-[var(--brand-purple-dark)]"
        >
          Add
        </button>
      </form>
    </section>
  );
}
