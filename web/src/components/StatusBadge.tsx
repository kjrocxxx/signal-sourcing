const STYLES: Record<string, string> = {
  NEW: "bg-[var(--brand-purple-light)] text-[var(--brand-purple-dark)]",
  REVIEWED: "bg-emerald-50 text-emerald-700",
  DISMISSED: "bg-neutral-100 text-neutral-500",
};

export function StatusBadge({ status }: { status: string }) {
  const style = STYLES[status] ?? STYLES.NEW;
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${style}`}>
      {status}
    </span>
  );
}
