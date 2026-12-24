import { prisma } from "@/lib/prisma";

// No dynamic API usage on this page otherwise — force per-request rendering
// so this always reflects live data instead of being baked in at build time
// (see the /settings docstring for why that matters here).
export const dynamic = "force-dynamic";

const DAYS = 14;

const PURPLE = "#7c3aed";
const ORANGE = "#f97316";
const EMERALD = "#0ca30c";
const MUTED = "#c7c2d9";

function StatTile({ label, value, accent }: { label: string; value: number; accent: string }) {
  return (
    <div className="rounded-xl border border-neutral-100 bg-white p-4 shadow-sm">
      <div className="flex items-center gap-2">
        <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: accent }} />
        <span className="text-xs font-medium text-neutral-500">{label}</span>
      </div>
      <div className="mt-1 text-2xl font-bold text-neutral-900">{value}</div>
    </div>
  );
}

function dateKey(d: Date) {
  return d.toISOString().slice(0, 10);
}

// Categorical palette, fixed order — reddit gets purple, press_rss gets
// orange, x gets near-black (matches its own brand color and its badge in
// SignalsTable). Any future source type falls back to a neutral gray
// rather than a new hue.
const SOURCE_COLORS: Record<string, string> = {
  reddit: PURPLE,
  press_rss: ORANGE,
  x: "#171717",
};
const FALLBACK_COLOR = "#a3a3a3";

export default async function AnalyticsPage() {
  const since = new Date();
  since.setUTCDate(since.getUTCDate() - (DAYS - 1));
  since.setUTCHours(0, 0, 0, 0);

  const [total, newCount, reviewedCount, dismissedCount, bySource, recent] = await Promise.all([
    prisma.signal.count(),
    prisma.signal.count({ where: { status: "NEW" } }),
    prisma.signal.count({ where: { status: "REVIEWED" } }),
    prisma.signal.count({ where: { status: "DISMISSED" } }),
    prisma.signal.groupBy({ by: ["sourceType"], _count: { _all: true } }),
    prisma.signal.findMany({
      where: { fetchedAt: { gte: since } },
      select: { fetchedAt: true },
    }),
  ]);

  const sourceCounts = Object.fromEntries(bySource.map((row) => [row.sourceType, row._count._all]));
  const sourceTotal = Object.values(sourceCounts).reduce((a, b) => a + b, 0);

  // Build conic-gradient stops for the donut ring.
  let cumulative = 0;
  const stops: string[] = [];
  Object.entries(sourceCounts).forEach(([source, count]) => {
    const start = (cumulative / sourceTotal) * 100;
    cumulative += count;
    const end = (cumulative / sourceTotal) * 100;
    stops.push(`${SOURCE_COLORS[source] ?? FALLBACK_COLOR} ${start}% ${end}%`);
  });
  const donutBackground =
    sourceTotal === 0 ? MUTED : `conic-gradient(${stops.join(", ")})`;

  const dayBuckets: Record<string, number> = {};
  for (let i = 0; i < DAYS; i++) {
    const d = new Date(since);
    d.setUTCDate(d.getUTCDate() + i);
    dayBuckets[dateKey(d)] = 0;
  }
  for (const { fetchedAt } of recent) {
    const key = dateKey(fetchedAt);
    if (key in dayBuckets) dayBuckets[key] += 1;
  }
  const days = Object.entries(dayBuckets);
  const maxDayCount = Math.max(1, ...days.map(([, count]) => count));

  return (
    <div className="w-full flex-1 px-8 py-6">
      <div className="mb-6">
        <h1 className="text-xl font-bold text-neutral-900">Analytics</h1>
        <p className="text-sm text-neutral-500">
          Overview of everything sourced so far. All figures are live, not cached.
        </p>
      </div>

      <div className="mb-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
        <StatTile label="Total signals" value={total} accent={PURPLE} />
        <StatTile label="New" value={newCount} accent={PURPLE} />
        <StatTile label="Reviewed" value={reviewedCount} accent={EMERALD} />
        <StatTile label="Dismissed" value={dismissedCount} accent="#a3a3a3" />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <section className="rounded-xl border border-neutral-100 bg-white p-5 shadow-sm">
          <h2 className="mb-4 text-sm font-semibold text-neutral-900">By source</h2>
          {sourceTotal === 0 ? (
            <p className="text-xs text-neutral-400">No signals yet.</p>
          ) : (
            <div className="flex items-center gap-6">
              <div
                className="relative h-32 w-32 shrink-0 rounded-full"
                style={{ background: donutBackground }}
              >
                <div className="absolute inset-3 flex items-center justify-center rounded-full bg-white">
                  <span className="text-lg font-bold text-neutral-900">{sourceTotal}</span>
                </div>
              </div>
              <div className="space-y-2">
                {Object.entries(sourceCounts).map(([source, count]) => (
                  <div key={source} className="flex items-center gap-2 text-sm">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: SOURCE_COLORS[source] ?? FALLBACK_COLOR }}
                    />
                    <span className="text-neutral-600">{source}</span>
                    <span className="font-semibold text-neutral-900">{count}</span>
                    <span className="text-xs text-neutral-400">
                      ({Math.round((count / sourceTotal) * 100)}%)
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        <section className="rounded-xl border border-neutral-100 bg-white p-5 shadow-sm">
          <h2 className="mb-4 text-sm font-semibold text-neutral-900">Last {DAYS} days</h2>
          <div className="flex h-32 gap-1">
            {days.map(([day, count]) => (
              <div
                key={day}
                className="flex h-full flex-1 flex-col justify-end gap-1"
                title={`${day}: ${count}`}
              >
                <div
                  className="w-full rounded-t"
                  style={{
                    height: `${Math.max(2, (count / maxDayCount) * 100)}%`,
                    backgroundColor: PURPLE,
                  }}
                />
              </div>
            ))}
          </div>
          <div className="mt-2 flex justify-between text-[10px] text-neutral-400">
            <span>{days[0]?.[0]}</span>
            <span>{days[days.length - 1]?.[0]}</span>
          </div>
        </section>
      </div>
    </div>
  );
}
