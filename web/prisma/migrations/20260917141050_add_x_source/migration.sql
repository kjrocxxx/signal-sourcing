-- AlterEnum
ALTER TYPE "SearchTermType" ADD VALUE 'X_QUERY';

-- AlterTable
ALTER TABLE "scraper_config" DROP COLUMN "reddit_max_items_per_query",
ADD COLUMN     "reddit_max_posts" INTEGER NOT NULL DEFAULT 50,
ADD COLUMN     "x_max_items" INTEGER NOT NULL DEFAULT 50;

