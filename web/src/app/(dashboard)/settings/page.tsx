import { prisma } from "@/lib/prisma";
import { TermList } from "@/components/TermList";
import { FeedList } from "@/components/FeedList";
import { getLatestRun } from "@/lib/github";

import {
  runWorkflowNow,
  updateRedditMaxPosts,
  updateSearchWindow,
  updateXMaxItems,
} from "./actions";

// Without this, Next.js statically prerenders this page AT BUILD TIME
// (it has no dynamic API usage like searchParams/cookies to force dynamic
// rendering on its own) — which runs these Prisma queries during the
// Vercel build itself, not per-request. That's both wrong (settings edits
// wouldn't show up without a full rebuild) and what caused a real deploy
// failure: the build tried to query tables that didn't exist yet in
// production, and the whole deployment failed as a result.
export const dynamic = "force-dynamic";

function MaxItemsField({
  title,
  description,
  defaultValue,
  action,
}: {
  title: string;
  description: string;
  defaultValue: number;
  action: (value: number) => Promise<void>;
}) {
  return (
    <section className="rounded-xl border border-neutral-100 bg-white p-5 shadow-sm">
      <h2 className="text-sm font-semibold text-neutral-900">{title}</h2>
      <p className="mb-3 text-xs text-neutral-500">{description}</p>
      <form
        action={async (formData: FormData) => {
          "use server";
          await action(Number(formData.get("max_items")));
        }}
        className="flex gap-2"
      >
        <input
          type="number"
          name="max_items"
          min={1}
          max={1000}
          defaultValue={defaultValue}
          className="w-24 rounded-lg border border-neutral-200 px-2.5 py-1.5 text-sm focus:border-[var(--brand-purple)] focus:outline-none focus:ring-2 focus:ring-[var(--brand-purple-light)]"
        />
        <button
          type="submit"
          className="rounded-lg bg-[var(--brand-purple)] px-4 py-1.5 text-sm font-medium text-white hover:bg-[var(--brand-purple-dark)]"
        >
          Save
        </button>
      </form>
    </section>
  );
}

function toDatetimeLocal(date: Date | null | undefined): string {
  if (!date) return "";
  // Format in UTC (not the server's local time) since search_from/to are
  // interpreted as UTC everywhere else (see updateSearchWindow, and
  // scraper/common/time_window.py).
  return date.toISOString().slice(0, 16);
}

function SearchWindowField({
  searchFrom,
  searchTo,
}: {
  searchFrom: Date | null;
  searchTo: Date | null;
}) {
  const hasOverride = searchFrom || searchTo;
  return (
    <section className="rounded-xl border border-neutral-100 bg-white p-5 shadow-sm">
      <h2 className="text-sm font-semibold text-neutral-900">Search time window</h2>
      <p className="mb-3 text-xs text-neutral-500">
        How far back Reddit, X, and RSS sourcing look for content. Defaults to a rolling last
        24 hours when left blank — set an explicit range below to override that (e.g. for a
        one-off historical backfill), or clear both to go back to the rolling default. Times
        are UTC.
      </p>
      <form
        action={async (formData: FormData) => {
          "use server";
          await updateSearchWindow(
            String(formData.get("from") ?? ""),
            String(formData.get("to") ?? "")
          );
        }}
        className="flex flex-wrap items-end gap-3"
      >
        <div className="flex flex-col gap-1">
          <label className="text-xs font-medium text-neutral-500">From</label>
          <input
            type="datetime-local"
            name="from"
            defaultValue={toDatetimeLocal(searchFrom)}
            placeholder="now − 24h"
            className="rounded-lg border border-neutral-200 px-2.5 py-1.5 text-sm focus:border-[var(--brand-purple)] focus:outline-none focus:ring-2 focus:ring-[var(--brand-purple-light)]"
          />
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-xs font-medium text-neutral-500">To</label>
          <input
            type="datetime-local"
            name="to"
            defaultValue={toDatetimeLocal(searchTo)}
            placeholder="now"
            className="rounded-lg border border-neutral-200 px-2.5 py-1.5 text-sm focus:border-[var(--brand-purple)] focus:outline-none focus:ring-2 focus:ring-[var(--brand-purple-light)]"
          />
        </div>
        <button
          type="submit"
          className="rounded-lg bg-[var(--brand-purple)] px-4 py-1.5 text-sm font-medium text-white hover:bg-[var(--brand-purple-dark)]"
        >
          Save
        </button>
        {hasOverride && (
          <button
            type="submit"
            formAction={async () => {
              "use server";
              await updateSearchWindow("", "");
            }}
            className="rounded-lg border border-neutral-200 px-4 py-1.5 text-sm font-medium text-neutral-600 hover:bg-neutral-50"
          >
            Reset to last 24h
          </button>
        )}
      </form>
      {!hasOverride && (
        <p className="mt-2 text-xs text-neutral-400">
          No override set — currently using the rolling last-24-hours default.
        </p>
      )}
    </section>
  );
}

const WORKFLOWS = [
  { file: "reddit-sourcing.yml", label: "Reddit sourcing" },
  { file: "x-sourcing.yml", label: "X sourcing" },
  { file: "rss-sourcing.yml", label: "RSS sourcing" },
] as const;

function formatRunStatus(run: Awaited<ReturnType<typeof getLatestRun>>) {
  if (!run) return { text: "No run data available", color: "text-neutral-400" };
  const when = new Date(run.createdAt).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
  if (run.status !== "completed") {
    return { text: `${when} — ${run.status}`, color: "text-[var(--brand-purple)]" };
  }
  if (run.conclusion === "success") {
    return { text: `${when} — success`, color: "text-emerald-600" };
  }
  return { text: `${when} — ${run.conclusion}`, color: "text-red-600" };
}

function ManualRunSection({
  runs,
}: {
  runs: { label: string; file: string; run: Awaited<ReturnType<typeof getLatestRun>> }[];
}) {
  return (
    <section className="rounded-xl border border-neutral-100 bg-white p-5 shadow-sm">
      <h2 className="text-sm font-semibold text-neutral-900">Manual run</h2>
      <p className="mb-3 text-xs text-neutral-500">
        Trigger a scraper immediately instead of waiting for its daily schedule. Uses the
        current search config above.
      </p>
      <div className="divide-y divide-neutral-50">
        {runs.map(({ label, file, run }) => {
          const { text, color } = formatRunStatus(run);
          return (
            <div key={file} className="flex items-center justify-between gap-3 py-3">
              <div>
                <div className="text-sm font-medium text-neutral-900">{label}</div>
                <div className={`text-xs ${color}`}>{text}</div>
              </div>
              <form
                action={async () => {
                  "use server";
                  await runWorkflowNow(file);
                }}
              >
                <button
                  type="submit"
                  className="rounded-lg border border-neutral-200 px-3 py-1.5 text-sm font-medium text-neutral-700 hover:bg-neutral-50"
                >
                  Run now
                </button>
              </form>
            </div>
          );
        })}
      </div>
    </section>
  );
}

export default async function SettingsPage() {
  const [
    qualifiers,
    fundingEvents,
    launchEvents,
    hiringEvents,
    buildInPublicEvents,
    competitors,
    complaints,
    feeds,
    config,
  ] = await Promise.all([
    prisma.termBankEntry.findMany({ where: { kind: "QUALIFIER" }, orderBy: { value: "asc" } }),
    prisma.termBankEntry.findMany({
      where: { kind: "EVENT", category: "FUNDING_ROUND" },
      orderBy: { value: "asc" },
    }),
    prisma.termBankEntry.findMany({
      where: { kind: "EVENT", category: "PRODUCT_LAUNCH" },
      orderBy: { value: "asc" },
    }),
    prisma.termBankEntry.findMany({
      where: { kind: "EVENT", category: "HIRING_SURGE" },
      orderBy: { value: "asc" },
    }),
    prisma.termBankEntry.findMany({
      where: { kind: "EVENT", category: "BUILD_IN_PUBLIC" },
      orderBy: { value: "asc" },
    }),
    prisma.termBankEntry.findMany({ where: { kind: "COMPETITOR_NAME" }, orderBy: { value: "asc" } }),
    prisma.termBankEntry.findMany({ where: { kind: "COMPLAINT_PHRASE" }, orderBy: { value: "asc" } }),
    prisma.rssFeed.findMany({ orderBy: { name: "asc" } }),
    prisma.scraperConfig.findUnique({ where: { id: "singleton" } }),
  ]);

  const runs = await Promise.all(
    WORKFLOWS.map(async ({ file, label }) => ({ file, label, run: await getLatestRun(file) }))
  );

  return (
    <div className="w-full max-w-3xl flex-1 px-8 py-6">
      <div className="mb-6">
        <h1 className="text-xl font-bold text-neutral-900">Search configuration</h1>
        <p className="text-sm text-neutral-500">
          One shared term bank drives Reddit, X, and RSS sourcing alike. Changes here take
          effect on the next scheduled scraper run — no code change or redeploy needed.
        </p>
      </div>

      <div className="space-y-6">
        <TermList
          title="Voice/AI qualifier terms"
          description="Used across every category except Competitor complaint — a match there needs one of these AND a category event term, both in the same post."
          kind="QUALIFIER"
          terms={qualifiers}
        />

        <TermList
          title="Funding round: event terms"
          description="Needs a qualifier term above AND one of these in the same post."
          kind="EVENT"
          category="FUNDING_ROUND"
          terms={fundingEvents}
        />

        <TermList
          title="Product launch: event terms"
          description="Needs a qualifier term above AND one of these in the same post."
          kind="EVENT"
          category="PRODUCT_LAUNCH"
          terms={launchEvents}
        />

        <TermList
          title="Hiring surge: event terms"
          description="Needs a qualifier term above AND one of these in the same post."
          kind="EVENT"
          category="HIRING_SURGE"
          terms={hiringEvents}
        />

        <TermList
          title="Build in public: event terms"
          description="Needs a qualifier term above AND one of these in the same post."
          kind="EVENT"
          category="BUILD_IN_PUBLIC"
          terms={buildInPublicEvents}
        />

        <TermList
          title="Competitor names"
          description="Competitor complaint needs one of these AND a complaint phrase below — no qualifier term required, the competitor name already establishes relevance."
          kind="COMPETITOR_NAME"
          terms={competitors}
        />

        <TermList
          title="Complaint language"
          description="Needs a competitor name above AND one of these in the same post."
          kind="COMPLAINT_PHRASE"
          terms={complaints}
        />

        <MaxItemsField
          title="Reddit: max posts per run"
          description="Total cap across the whole run (all search terms combined) — not per term. Reddit search input is the qualifier terms + competitor names above, one actor call."
          defaultValue={config?.redditMaxPosts ?? 50}
          action={updateRedditMaxPosts}
        />

        <MaxItemsField
          title="X: max tweets per run"
          description="Total cap across the whole run. Same search input as Reddit: qualifier terms + competitor names, one actor call."
          defaultValue={config?.xMaxItems ?? 50}
          action={updateXMaxItems}
        />

        <SearchWindowField searchFrom={config?.searchFrom ?? null} searchTo={config?.searchTo ?? null} />

        <FeedList feeds={feeds} />

        <ManualRunSection runs={runs} />
      </div>
    </div>
  );
}
