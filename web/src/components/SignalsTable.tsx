import type { Signal } from "@prisma/client";

import { updateSignalStatus } from "@/app/(dashboard)/actions";
import { StatusBadge } from "@/components/StatusBadge";

const SOURCE_STYLES: Record<string, string> = {
  reddit: "bg-[var(--brand-purple-light)] text-[var(--brand-purple-dark)]",
  press_rss: "bg-[var(--brand-orange-light)] text-[var(--brand-orange)]",
  x: "bg-neutral-900 text-white",
};

function SourceBadge({ source }: { source: string }) {
  const style = SOURCE_STYLES[source] ?? "bg-neutral-100 text-neutral-600";
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${style}`}>
      {source}
    </span>
  );
}

function formatDate(date: Date | null) {
  if (!date) return "—";
  return new Date(date).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export function SignalsTable({ signals }: { signals: Signal[] }) {
  if (signals.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-neutral-200 bg-white p-10 text-center text-sm text-neutral-500">
        No signals match these filters.
      </div>
    );
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-neutral-100 bg-white shadow-sm">
      <table className="min-w-full divide-y divide-neutral-100 text-sm">
        <thead className="bg-neutral-50/70">
          <tr>
            <th className="px-4 py-3 text-left font-medium text-neutral-500">Source</th>
            <th className="px-4 py-3 text-left font-medium text-neutral-500">Signal</th>
            <th className="px-4 py-3 text-left font-medium text-neutral-500">Posted</th>
            <th className="px-4 py-3 text-left font-medium text-neutral-500">Fetched</th>
            <th className="px-4 py-3 text-left font-medium text-neutral-500">Status</th>
            <th className="px-4 py-3 text-left font-medium text-neutral-500">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-neutral-50">
          {signals.map((signal) => (
            <tr key={signal.id} className="align-top hover:bg-neutral-50/50">
              <td className="px-4 py-3 whitespace-nowrap">
                <SourceBadge source={signal.sourceType} />
              </td>
              <td className="max-w-md px-4 py-3">
                <a
                  href={signal.sourceUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="font-medium text-neutral-900 underline decoration-neutral-300 underline-offset-2 hover:text-[var(--brand-purple)] hover:decoration-[var(--brand-purple)]"
                >
                  {signal.rawText.slice(0, 140) || signal.sourceUrl}
                  {signal.rawText.length > 140 ? "…" : ""}
                </a>
              </td>
              <td className="px-4 py-3 whitespace-nowrap text-neutral-500">
                {formatDate(signal.postedAt)}
              </td>
              <td className="px-4 py-3 whitespace-nowrap text-neutral-500">
                {formatDate(signal.fetchedAt)}
              </td>
              <td className="px-4 py-3 whitespace-nowrap">
                <StatusBadge status={signal.status} />
              </td>
              <td className="px-4 py-3 whitespace-nowrap">
                <div className="flex gap-3">
                  <form
                    action={async () => {
                      "use server";
                      await updateSignalStatus(signal.id, "REVIEWED");
                    }}
                  >
                    <button className="text-xs font-medium text-emerald-600 hover:underline">
                      Mark reviewed
                    </button>
                  </form>
                  <form
                    action={async () => {
                      "use server";
                      await updateSignalStatus(signal.id, "DISMISSED");
                    }}
                  >
                    <button className="text-xs font-medium text-neutral-400 hover:underline">
                      Dismiss
                    </button>
                  </form>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
