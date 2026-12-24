"use server";

import { revalidatePath } from "next/cache";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { triggerWorkflow } from "@/lib/github";

async function requireSession() {
  const session = await auth();
  if (!session) {
    throw new Error("Not authenticated");
  }
}

type TermKind = "QUALIFIER" | "EVENT" | "COMPETITOR_NAME" | "COMPLAINT_PHRASE";
type SignalCategory =
  | "FUNDING_ROUND"
  | "PRODUCT_LAUNCH"
  | "HIRING_SURGE"
  | "BUILD_IN_PUBLIC"
  | "COMPETITOR_COMPLAINT"
  | "NONE";

export async function addTermBankEntry(kind: TermKind, value: string, category: SignalCategory = "NONE") {
  await requireSession();
  const trimmed = value.trim();
  if (!trimmed) return;

  await prisma.termBankEntry.upsert({
    where: { kind_category_value: { kind, category, value: trimmed } },
    update: {},
    create: { kind, category, value: trimmed },
  });

  revalidatePath("/settings");
}

export async function removeTermBankEntry(id: string) {
  await requireSession();
  await prisma.termBankEntry.delete({ where: { id } });
  revalidatePath("/settings");
}

export async function addRssFeed(name: string, url: string) {
  await requireSession();
  const trimmedName = name.trim();
  const trimmedUrl = url.trim();
  if (!trimmedName || !trimmedUrl) return;

  await prisma.rssFeed.upsert({
    where: { name: trimmedName },
    update: { url: trimmedUrl },
    create: { name: trimmedName, url: trimmedUrl },
  });

  revalidatePath("/settings");
}

export async function removeRssFeed(id: string) {
  await requireSession();
  await prisma.rssFeed.delete({ where: { id } });
  revalidatePath("/settings");
}

export async function updateRedditMaxPosts(redditMaxPosts: number) {
  await requireSession();
  if (!Number.isInteger(redditMaxPosts) || redditMaxPosts < 1) {
    throw new Error("redditMaxPosts must be a positive integer");
  }

  await prisma.scraperConfig.upsert({
    where: { id: "singleton" },
    update: { redditMaxPosts },
    create: { id: "singleton", redditMaxPosts },
  });

  revalidatePath("/settings");
}

export async function updateXMaxItems(xMaxItems: number) {
  await requireSession();
  if (!Number.isInteger(xMaxItems) || xMaxItems < 1) {
    throw new Error("xMaxItems must be a positive integer");
  }

  await prisma.scraperConfig.upsert({
    where: { id: "singleton" },
    update: { xMaxItems },
    create: { id: "singleton", xMaxItems },
  });

  revalidatePath("/settings");
}

/**
 * from/to: datetime-local input values ("2026-09-21T14:30") or empty
 * strings to clear the override back to the rolling-last-24h default.
 * Interpreted as UTC (matches what the scrapers assume — see
 * scraper/common/time_window.py).
 */
export async function updateSearchWindow(from: string, to: string) {
  await requireSession();

  const searchFrom = from ? new Date(`${from}:00Z`) : null;
  const searchTo = to ? new Date(`${to}:00Z`) : null;

  await prisma.scraperConfig.upsert({
    where: { id: "singleton" },
    update: { searchFrom, searchTo },
    create: { id: "singleton", searchFrom, searchTo },
  });

  revalidatePath("/settings");
}

export async function runWorkflowNow(workflowFile: string) {
  await requireSession();
  await triggerWorkflow(workflowFile);
  revalidatePath("/settings");
}
