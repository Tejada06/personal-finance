CREATE TYPE "public"."installment_plan_status" AS ENUM('active', 'completed', 'cancelled_early');--> statement-breakpoint
ALTER TYPE "public"."transaction_type" ADD VALUE 'adjustment';--> statement-breakpoint
ALTER TABLE "categories" ADD COLUMN "monthly_budget_cents" integer;--> statement-breakpoint
ALTER TABLE "installment_plans" ADD COLUMN "status" "installment_plan_status" DEFAULT 'active' NOT NULL;--> statement-breakpoint
ALTER TABLE "transactions" ADD COLUMN "dedup_fingerprint" text;--> statement-breakpoint
CREATE INDEX "idx_tx_dedup" ON "transactions" USING btree ("dedup_fingerprint","created_at");