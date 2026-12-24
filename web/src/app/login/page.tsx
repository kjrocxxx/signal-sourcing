"use client";

import { useActionState } from "react";

import { LogoMark } from "@/components/icons";
import { authenticate } from "./actions";

export default function LoginPage() {
  const [errorMessage, formAction, isPending] = useActionState(authenticate, undefined);

  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--background)] px-4">
      <form
        action={formAction}
        className="w-full max-w-sm space-y-4 rounded-2xl border border-neutral-100 bg-white p-8 shadow-sm"
      >
        <div className="mb-2 flex flex-col items-center text-center">
          <LogoMark className="mb-3 h-10 w-10 text-[var(--brand-purple)]" />
          <h1 className="text-lg font-bold text-neutral-900">Signal Sourcing</h1>
          <p className="text-sm text-neutral-500">Sign in to view sourced signals.</p>
        </div>

        <div className="space-y-1">
          <label htmlFor="email" className="text-sm font-medium text-neutral-700">
            Email
          </label>
          <input
            id="email"
            name="email"
            type="email"
            required
            className="w-full rounded-lg border border-neutral-200 px-3 py-2 text-sm focus:border-[var(--brand-purple)] focus:outline-none focus:ring-2 focus:ring-[var(--brand-purple-light)]"
          />
        </div>

        <div className="space-y-1">
          <label htmlFor="password" className="text-sm font-medium text-neutral-700">
            Password
          </label>
          <input
            id="password"
            name="password"
            type="password"
            required
            className="w-full rounded-lg border border-neutral-200 px-3 py-2 text-sm focus:border-[var(--brand-purple)] focus:outline-none focus:ring-2 focus:ring-[var(--brand-purple-light)]"
          />
        </div>

        {errorMessage && <p className="text-sm text-red-600">{errorMessage}</p>}

        <button
          type="submit"
          disabled={isPending}
          className="w-full rounded-lg bg-[var(--brand-purple)] px-3 py-2 text-sm font-medium text-white hover:bg-[var(--brand-purple-dark)] disabled:opacity-50"
        >
          {isPending ? "Signing in…" : "Sign in"}
        </button>
      </form>
    </div>
  );
}
