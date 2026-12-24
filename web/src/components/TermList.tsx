import { addTermBankEntry, removeTermBankEntry } from "@/app/(dashboard)/settings/actions";

type TermKind = "QUALIFIER" | "EVENT" | "COMPETITOR_NAME" | "COMPLAINT_PHRASE";
type SignalCategory =
  | "FUNDING_ROUND"
  | "PRODUCT_LAUNCH"
  | "HIRING_SURGE"
  | "BUILD_IN_PUBLIC"
  | "COMPETITOR_COMPLAINT";

export function TermList({
  title,
  description,
  kind,
  category,
  terms,
}: {
  title: string;
  description: string;
  kind: TermKind;
  category?: SignalCategory;
  terms: { id: string; value: string }[];
}) {
  return (
    <section className="rounded-xl border border-neutral-100 bg-white p-5 shadow-sm">
      <h2 className="text-sm font-semibold text-neutral-900">{title}</h2>
      <p className="mb-3 text-xs text-neutral-500">{description}</p>

      <ul className="mb-3 flex flex-wrap gap-2">
        {terms.map((term) => (
          <li
            key={term.id}
            className="flex items-center gap-1.5 rounded-full bg-[var(--brand-purple-light)] py-1 pl-3 pr-2 text-xs text-[var(--brand-purple-dark)]"
          >
            {term.value}
            <form
              action={async () => {
                "use server";
                await removeTermBankEntry(term.id);
              }}
            >
              <button
                type="submit"
                aria-label={`Remove ${term.value}`}
                className="rounded-full px-1 text-[var(--brand-purple)]/60 hover:bg-white/60 hover:text-[var(--brand-purple-dark)]"
              >
                ×
              </button>
            </form>
          </li>
        ))}
        {terms.length === 0 && (
          <li className="text-xs text-neutral-400">None configured — nothing will match this category.</li>
        )}
      </ul>

      <form
        action={async (formData: FormData) => {
          "use server";
          const value = String(formData.get("value") ?? "");
          await addTermBankEntry(kind, value, category);
        }}
        className="flex gap-2"
      >
        <input
          type="text"
          name="value"
          required
          placeholder="add a term…"
          className="flex-1 rounded-lg border border-neutral-200 px-2.5 py-1.5 text-sm focus:border-[var(--brand-purple)] focus:outline-none focus:ring-2 focus:ring-[var(--brand-purple-light)]"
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
