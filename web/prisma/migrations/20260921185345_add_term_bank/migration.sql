-- CreateEnum
CREATE TYPE "SignalCategory" AS ENUM ('FUNDING_ROUND', 'PRODUCT_LAUNCH', 'HIRING_SURGE', 'BUILD_IN_PUBLIC', 'COMPETITOR_COMPLAINT', 'NONE');

-- CreateEnum
CREATE TYPE "TermKind" AS ENUM ('QUALIFIER', 'EVENT', 'COMPETITOR_NAME', 'COMPLAINT_PHRASE');

-- DropTable
DROP TABLE "search_terms";

-- DropEnum
DROP TYPE "SearchTermType";

-- CreateTable
CREATE TABLE "term_bank" (
    "id" TEXT NOT NULL,
    "kind" "TermKind" NOT NULL,
    "category" "SignalCategory" NOT NULL DEFAULT 'NONE',
    "value" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "term_bank_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "term_bank_kind_category_value_key" ON "term_bank"("kind", "category", "value");

