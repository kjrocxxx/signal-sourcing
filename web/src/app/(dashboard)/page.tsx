import type { Prisma } from "@prisma/client";

import { prisma } from "@/lib/prisma";
import { Filters } from "@/components/Filters";
import { SignalsTable } from "@/components/SignalsTable";

const PAGE_SIZE = 50;

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;

  const sourceType = typeof params.source_type === "string" ? params.source_type : undefined;
  const status = typeof params.status === "string" ? params.status : undefined;
  const q = typeof params.q === "string" ? params.q : undefined;
  const page = Math.max(1, Number(params.page) || 1);

  const where: Prisma.SignalWhereInput = {
    ...(sourceType ? { sourceType } : {}),
    ...(status ? { status: status as Prisma.EnumSignalStatusFilter["equals"] } : {}),
    ...(q
      ? {
          OR: [
            { rawText: { contains: q, mode: "insensitive" } },
            { sourceUrl: { contains: q, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  const [signals, total] = await Promise.all([
    prisma.signal.findMany({
      where,
      orderBy: { fetchedAt: "desc" },
      take: PAGE_SIZE,
      skip: (page - 1) * PAGE_SIZE,
    }),
    prisma.signal.count({ where }),
  ]);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div className="w-full flex-1 px-8 py-6">
      <div className="mb-6">
        <h1 className="text-xl font-bold text-neutral-900">Sourced signals</h1>
        <p className="text-sm text-neutral-500">
          {total} signal{total === 1 ? "" : "s"} matching current filters
        </p>
      </div>

      <div className="mb-6">
        <Filters sourceType={sourceType} status={status} q={q} />
      </div>

      <SignalsTable signals={signals} />

      {totalPages > 1 && (
        <div className="mt-4 flex items-center justify-between text-sm text-neutral-500">
          <span>
            Page {page} of {totalPages}
          </span>
          <div className="flex gap-2">
            {page > 1 && (
              <a
                className="rounded-lg border border-neutral-200 bg-white px-3 py-1.5 hover:border-[var(--brand-purple)] hover:text-[var(--brand-purple)]"
                href={`?${new URLSearchParams({ ...params, page: String(page - 1) } as Record<string, string>).toString()}`}
              >
                Previous
              </a>
            )}
            {page < totalPages && (
              <a
                className="rounded-lg border border-neutral-200 bg-white px-3 py-1.5 hover:border-[var(--brand-purple)] hover:text-[var(--brand-purple)]"
                href={`?${new URLSearchParams({ ...params, page: String(page + 1) } as Record<string, string>).toString()}`}
              >
                Next
              </a>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
