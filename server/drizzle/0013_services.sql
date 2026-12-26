CREATE TYPE "public"."product_kind" AS ENUM('digital', 'service');--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "kind" "product_kind" DEFAULT 'digital' NOT NULL;--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "next_steps" text;