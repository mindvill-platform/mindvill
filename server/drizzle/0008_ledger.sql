CREATE TYPE "public"."fee_payer" AS ENUM('creator', 'customer');--> statement-breakpoint
CREATE TYPE "public"."ledger_account" AS ENUM('provider_clearing', 'creator_awaiting', 'creator_settled', 'creator_recoverable', 'platform_fee_revenue', 'provider_fee_expense', 'fee_waiver_expense', 'refunds_chargebacks', 'referral_payable');--> statement-breakpoint
CREATE TYPE "public"."ledger_kind" AS ENUM('sale', 'settlement', 'refund', 'chargeback', 'reversal', 'adjustment');--> statement-breakpoint
CREATE TYPE "public"."settlement_status" AS ENUM('awaiting_settlement', 'settled', 'refunded', 'failed', 'disputed');--> statement-breakpoint
CREATE TABLE "ledger_entries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"transaction_id" uuid NOT NULL,
	"account" "ledger_account" NOT NULL,
	"store_id" uuid,
	"amount" bigint NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "ledger_entries" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "ledger_transactions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"idempotency_key" text NOT NULL,
	"kind" "ledger_kind" NOT NULL,
	"store_id" uuid,
	"order_id" uuid,
	"reverses_id" uuid,
	"memo" text NOT NULL,
	"reference" text,
	"created_by" uuid,
	"occurred_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "ledger_transactions_idempotency_key_unique" UNIQUE("idempotency_key")
);
--> statement-breakpoint
ALTER TABLE "ledger_transactions" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "list_price" integer;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "provider_fee" integer;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "platform_fee" integer;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "fee_payer" "fee_payer";--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "fee_waived" boolean;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "creator_net" integer;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "provider" text;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "settlement_reference" text;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "settlement_status" "settlement_status";--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "expected_settlement_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "settled_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "refunded_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "stores" ADD COLUMN "fee_payer" "fee_payer";--> statement-breakpoint
ALTER TABLE "stores" ADD COLUMN "fee_waiver_until" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "stores" ADD COLUMN "fee_waiver_limit" bigint;--> statement-breakpoint
ALTER TABLE "ledger_entries" ADD CONSTRAINT "ledger_entries_transaction_id_ledger_transactions_id_fk" FOREIGN KEY ("transaction_id") REFERENCES "public"."ledger_transactions"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ledger_entries" ADD CONSTRAINT "ledger_entries_store_id_stores_id_fk" FOREIGN KEY ("store_id") REFERENCES "public"."stores"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ledger_transactions" ADD CONSTRAINT "ledger_transactions_store_id_stores_id_fk" FOREIGN KEY ("store_id") REFERENCES "public"."stores"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ledger_transactions" ADD CONSTRAINT "ledger_transactions_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ledger_transactions" ADD CONSTRAINT "ledger_transactions_reverses_id_ledger_transactions_id_fk" FOREIGN KEY ("reverses_id") REFERENCES "public"."ledger_transactions"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ledger_transactions" ADD CONSTRAINT "ledger_transactions_created_by_profiles_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."profiles"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "ledger_entries_tx_idx" ON "ledger_entries" USING btree ("transaction_id");--> statement-breakpoint
CREATE INDEX "ledger_entries_account_idx" ON "ledger_entries" USING btree ("account","store_id");--> statement-breakpoint
CREATE INDEX "ledger_tx_store_idx" ON "ledger_transactions" USING btree ("store_id","occurred_at");--> statement-breakpoint
CREATE INDEX "ledger_tx_order_idx" ON "ledger_transactions" USING btree ("order_id");--> statement-breakpoint
CREATE UNIQUE INDEX "ledger_tx_reverses_idx" ON "ledger_transactions" USING btree ("reverses_id");--> statement-breakpoint
-- Ledger rules, kept in the database so no code path can break them (Addendum A §6)
ALTER TABLE "ledger_entries" ADD CONSTRAINT "ledger_entries_amount_not_zero" CHECK ("amount" <> 0);--> statement-breakpoint
ALTER TABLE "ledger_entries" ADD CONSTRAINT "ledger_entries_store_matches_account" CHECK (
  ("account" IN ('creator_awaiting', 'creator_settled', 'creator_recoverable')) = ("store_id" IS NOT NULL)
);--> statement-breakpoint
-- Append-only: entries and transactions are never edited or deleted. Corrections post a reversal.
CREATE FUNCTION "ledger_refuse_change"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'The ledger is append-only: post a reversal instead of changing %', TG_TABLE_NAME
    USING ERRCODE = 'restrict_violation';
END $$;--> statement-breakpoint
CREATE TRIGGER "ledger_entries_append_only" BEFORE UPDATE OR DELETE ON "ledger_entries"
  FOR EACH ROW EXECUTE FUNCTION "ledger_refuse_change"();--> statement-breakpoint
CREATE TRIGGER "ledger_transactions_append_only" BEFORE UPDATE OR DELETE ON "ledger_transactions"
  FOR EACH ROW EXECUTE FUNCTION "ledger_refuse_change"();--> statement-breakpoint
-- Balanced: checked at commit, once all of a transaction's entries are in. At least two entries
-- that sum to zero, so a transaction with no entries is refused too.
CREATE FUNCTION "ledger_check_balanced"() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  tx_id uuid;
  n integer;
  total numeric;
BEGIN
  -- Separate branches: PL/pgSQL looks a NEW field up only when its line runs
  IF TG_TABLE_NAME = 'ledger_entries' THEN
    tx_id := NEW."transaction_id";
  ELSE
    tx_id := NEW."id";
  END IF;
  SELECT count(*), coalesce(sum("amount"), 0) INTO n, total FROM "ledger_entries" WHERE "transaction_id" = tx_id;
  IF n < 2 OR total <> 0 THEN
    RAISE EXCEPTION 'Ledger transaction % is unbalanced (% entries, total %)', tx_id, n, total
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NULL;
END $$;--> statement-breakpoint
CREATE CONSTRAINT TRIGGER "ledger_entries_balanced" AFTER INSERT ON "ledger_entries"
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION "ledger_check_balanced"();--> statement-breakpoint
CREATE CONSTRAINT TRIGGER "ledger_transactions_balanced" AFTER INSERT ON "ledger_transactions"
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION "ledger_check_balanced"();
