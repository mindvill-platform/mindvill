CREATE TYPE "public"."pro_payment_status" AS ENUM('pending', 'paid', 'refunded');--> statement-breakpoint
CREATE TYPE "public"."pro_period" AS ENUM('month', 'year');--> statement-breakpoint
CREATE TABLE "pro_payments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"period" "pro_period" NOT NULL,
	"amount" integer NOT NULL,
	"status" "pro_payment_status" DEFAULT 'pending' NOT NULL,
	"provider" text NOT NULL,
	"payment_reference" text NOT NULL,
	"paid_at" timestamp with time zone,
	"starts_at" timestamp with time zone,
	"ends_at" timestamp with time zone,
	"refunded_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "pro_payments_payment_reference_unique" UNIQUE("payment_reference")
);
--> statement-breakpoint
ALTER TABLE "pro_payments" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN "pro_until" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "pro_payments" ADD CONSTRAINT "pro_payments_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "pro_payments_user_idx" ON "pro_payments" USING btree ("user_id","created_at");