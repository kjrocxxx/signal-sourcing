import { auth, signOut } from "@/lib/auth";
import { SidebarNav } from "@/components/SidebarNav";
import { LogoMark } from "@/components/icons";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();

  return (
    <div className="flex min-h-screen">
      <aside className="flex w-60 shrink-0 flex-col border-r border-neutral-100 bg-white px-4 py-5">
        <div className="mb-8 flex items-center gap-2 px-2">
          <LogoMark className="h-7 w-7 text-[var(--brand-purple)]" />
          <span className="text-sm font-bold tracking-tight text-neutral-900">Signal Sourcing</span>
        </div>
        <SidebarNav />
      </aside>

      <div className="flex flex-1 flex-col">
        <header className="flex h-16 shrink-0 items-center justify-end border-b border-neutral-100 bg-white px-6">
          <div className="flex items-center gap-3">
            <span className="text-sm text-neutral-500">{session?.user?.email}</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--brand-orange-light)] text-xs font-bold text-[var(--brand-orange)]">
              {session?.user?.email?.[0]?.toUpperCase() ?? "?"}
            </span>
            <form
              action={async () => {
                "use server";
                await signOut({ redirectTo: "/login" });
              }}
            >
              <button className="rounded-lg border border-neutral-200 px-3 py-1.5 text-sm font-medium text-neutral-600 hover:bg-neutral-50">
                Sign out
              </button>
            </form>
          </div>
        </header>
        <main className="flex flex-1 flex-col bg-[var(--background)]">{children}</main>
      </div>
    </div>
  );
}
