-- CreateEnum
CREATE TYPE "SignalStatus" AS ENUM ('NEW', 'REVIEWED', 'DISMISSED');

-- CreateTable
CREATE TABLE "signals" (
    "id" TEXT NOT NULL,
    "signal_id" TEXT NOT NULL,
    "source_type" TEXT NOT NULL,
    "source_url" TEXT NOT NULL,
    "raw_text" TEXT NOT NULL,
    "posted_at" TIMESTAMP(3),
    "fetched_at" TIMESTAMP(3) NOT NULL,
    "extra_json" JSONB NOT NULL,
    "status" "SignalStatus" NOT NULL DEFAULT 'NEW',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "signals_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "users" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "name" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "signals_signal_id_key" ON "signals"("signal_id");

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");
