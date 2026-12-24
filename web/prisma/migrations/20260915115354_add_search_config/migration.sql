-- CreateEnum
CREATE TYPE "SearchTermType" AS ENUM ('REDDIT_QUERY', 'RSS_KEYWORD');

-- CreateTable
CREATE TABLE "search_terms" (
    "id" TEXT NOT NULL,
    "type" "SearchTermType" NOT NULL,
    "value" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "search_terms_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "rss_feeds" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "rss_feeds_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "scraper_config" (
    "id" TEXT NOT NULL DEFAULT 'singleton',
    "reddit_max_items_per_query" INTEGER NOT NULL DEFAULT 25,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "scraper_config_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "search_terms_type_value_key" ON "search_terms"("type", "value");

-- CreateIndex
CREATE UNIQUE INDEX "rss_feeds_name_key" ON "rss_feeds"("name");
