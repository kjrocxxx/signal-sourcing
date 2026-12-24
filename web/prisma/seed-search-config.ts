/**
 * One-time seed of the default term bank (shared by reddit_sourcing.py,
 * x_sourcing.py, and rss_sourcing.py) plus default RSS feeds and scraper
 * config. Safe to re-run — uses upsert/skipDuplicates, won't create
 * duplicates or clobber values someone has since edited from /settings.
 *
 * Run with: npx tsx prisma/seed-search-config.ts
 */
import { prisma } from "../src/lib/prisma";

// Used across every category except COMPETITOR_COMPLAINT, which needs no
// qualifier — a competitor name already establishes relevance there.
const QUALIFIER_TERMS = [
  "voice agent", "voice agents", "voice AI", "conversational AI", "TTS API",
  "text-to-speech", "text to speech", "speech synthesis", "speech-to-speech",
  "voice cloning", "voice bot", "voice assistant", "speech recognition",
  "real-time voice", "voice interface", "multilingual voice", "dubbing AI",
  "AI dubbing", "IVR AI", "call center AI",
];

const EVENTS_BY_CATEGORY = {
  FUNDING_ROUND: [
    "raised $", "raises $", "Series A", "Series B", "Series C", "seed round",
    "seed funding", "closes funding round", "backed by", "secures funding",
    "pre-seed",
  ],
  PRODUCT_LAUNCH: [
    "launching", "just shipped", "excited to announce", "introducing",
    "now live", "beta access", "waitlist open", "we built", "we're live",
  ],
  HIRING_SURGE: [
    "we're hiring", "join our team", "now hiring", "voice engineer",
    "conversational AI engineer", "TTS engineer", "speech engineer",
    "speech scientist", "ML engineer voice",
  ],
  BUILD_IN_PUBLIC: [
    "building in public", "day 1 of building", "shipped today",
    "working on a voice agent", "indie hacker", "solo founder building",
    "bootstrapping",
  ],
} as const;

// Only used by COMPETITOR_COMPLAINT — no qualifier term required there.
const COMPETITOR_NAMES = [
  "Competitor A", "Competitor B", // replace with your own
];

const COMPLAINT_PHRASES = [
  "switching from", "alternative to", "frustrated with", "latency issues",
  "too slow", "down again", "outage", "rate limited", "too expensive",
  "pricing is", "support is slow", "anyone have a good alternative",
  "looking for an alternative", "migrating away from",
];

const RSS_FEEDS: Record<string, string> = {
  techcrunch_ai: "https://techcrunch.com/category/artificial-intelligence/feed/",
  crunchbase_news: "https://news.crunchbase.com/feed/",
  prnewswire_tech: "https://www.prnewswire.com/rss/technology-latest-news/technology-latest-news-list.rss",
};

async function main() {
  await prisma.termBankEntry.createMany({
    data: QUALIFIER_TERMS.map((value) => ({ kind: "QUALIFIER" as const, value })),
    skipDuplicates: true,
  });

  for (const [category, events] of Object.entries(EVENTS_BY_CATEGORY)) {
    await prisma.termBankEntry.createMany({
      data: events.map((value) => ({
        kind: "EVENT" as const,
        category: category as keyof typeof EVENTS_BY_CATEGORY,
        value,
      })),
      skipDuplicates: true,
    });
  }

  await prisma.termBankEntry.createMany({
    data: COMPETITOR_NAMES.map((value) => ({ kind: "COMPETITOR_NAME" as const, value })),
    skipDuplicates: true,
  });

  await prisma.termBankEntry.createMany({
    data: COMPLAINT_PHRASES.map((value) => ({ kind: "COMPLAINT_PHRASE" as const, value })),
    skipDuplicates: true,
  });

  for (const [name, url] of Object.entries(RSS_FEEDS)) {
    await prisma.rssFeed.upsert({
      where: { name },
      update: { url },
      create: { name, url },
    });
  }

  await prisma.scraperConfig.upsert({
    where: { id: "singleton" },
    update: {},
    create: { id: "singleton", redditMaxPosts: 50, xMaxItems: 50 },
  });

  const [qualifierCount, eventCount, competitorCount, complaintCount, feedCount] = await Promise.all([
    prisma.termBankEntry.count({ where: { kind: "QUALIFIER" } }),
    prisma.termBankEntry.count({ where: { kind: "EVENT" } }),
    prisma.termBankEntry.count({ where: { kind: "COMPETITOR_NAME" } }),
    prisma.termBankEntry.count({ where: { kind: "COMPLAINT_PHRASE" } }),
    prisma.rssFeed.count(),
  ]);
  console.log(
    `Seeded: ${qualifierCount} qualifiers, ${eventCount} event terms, ` +
      `${competitorCount} competitor names, ${complaintCount} complaint phrases, ` +
      `${feedCount} RSS feeds.`
  );
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
