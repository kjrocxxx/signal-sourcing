-- AlterTable
ALTER TABLE "scraper_config" ADD COLUMN "reddit_max_posts" INTEGER NOT NULL DEFAULT 50;

-- DropTable
DROP TABLE "reddit_subreddits";
