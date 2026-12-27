CREATE TYPE "public"."builder_role" AS ENUM('user', 'assistant', 'tool', 'notice');--> statement-breakpoint
CREATE TABLE "builder_chats" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"title" text NOT NULL,
	"doc" jsonb,
	"pending" boolean DEFAULT false NOT NULL,
	"busy_until" timestamp with time zone,
	"stop_requested" boolean DEFAULT false NOT NULL,
	"product_id" uuid,
	"product_file_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "builder_chats" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "builder_messages" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "builder_messages_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"chat_id" uuid NOT NULL,
	"role" "builder_role" NOT NULL,
	"text" text,
	"content" json,
	"excluded" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "builder_messages" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "builder_usage" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "builder_usage_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"user_id" uuid NOT NULL,
	"chat_id" uuid,
	"model" text NOT NULL,
	"input_tokens" integer NOT NULL,
	"cache_write_tokens" integer NOT NULL,
	"cache_read_tokens" integer NOT NULL,
	"output_tokens" integer NOT NULL,
	"searches" integer NOT NULL,
	"cost_micros" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "builder_usage" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "builder_chats" ADD CONSTRAINT "builder_chats_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "builder_chats" ADD CONSTRAINT "builder_chats_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "builder_chats" ADD CONSTRAINT "builder_chats_product_file_id_product_files_id_fk" FOREIGN KEY ("product_file_id") REFERENCES "public"."product_files"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "builder_messages" ADD CONSTRAINT "builder_messages_chat_id_builder_chats_id_fk" FOREIGN KEY ("chat_id") REFERENCES "public"."builder_chats"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "builder_usage" ADD CONSTRAINT "builder_usage_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "builder_usage" ADD CONSTRAINT "builder_usage_chat_id_builder_chats_id_fk" FOREIGN KEY ("chat_id") REFERENCES "public"."builder_chats"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "builder_chats_user_idx" ON "builder_chats" USING btree ("user_id","updated_at");--> statement-breakpoint
CREATE INDEX "builder_chats_product_idx" ON "builder_chats" USING btree ("product_id");--> statement-breakpoint
CREATE INDEX "builder_messages_chat_idx" ON "builder_messages" USING btree ("chat_id","id");--> statement-breakpoint
CREATE INDEX "builder_usage_user_idx" ON "builder_usage" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE INDEX "builder_usage_time_idx" ON "builder_usage" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "builder_usage_chat_idx" ON "builder_usage" USING btree ("chat_id");