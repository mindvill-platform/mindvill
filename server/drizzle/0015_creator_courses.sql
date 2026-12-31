ALTER TYPE "public"."product_kind" ADD VALUE 'course';--> statement-breakpoint
CREATE TABLE "course_lessons" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"product_id" uuid NOT NULL,
	"chapter" text,
	"title" text NOT NULL,
	"body" text NOT NULL,
	"video_url" text,
	"quiz" text DEFAULT '' NOT NULL,
	"position" integer NOT NULL,
	"free_preview" boolean DEFAULT false NOT NULL,
	"published_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "course_lessons" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "course_progress" (
	"order_id" uuid NOT NULL,
	"lesson_id" uuid NOT NULL,
	"done_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "course_progress_order_id_lesson_id_pk" PRIMARY KEY("order_id","lesson_id")
);
--> statement-breakpoint
ALTER TABLE "course_progress" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "pro_reminders" (
	"user_id" uuid NOT NULL,
	"pro_until" timestamp with time zone NOT NULL,
	"stage" text NOT NULL,
	"sent_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "pro_reminders_user_id_pro_until_stage_pk" PRIMARY KEY("user_id","pro_until","stage")
);
--> statement-breakpoint
ALTER TABLE "pro_reminders" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "course_lessons" ADD CONSTRAINT "course_lessons_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "course_progress" ADD CONSTRAINT "course_progress_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "course_progress" ADD CONSTRAINT "course_progress_lesson_id_course_lessons_id_fk" FOREIGN KEY ("lesson_id") REFERENCES "public"."course_lessons"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pro_reminders" ADD CONSTRAINT "pro_reminders_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "course_lessons_product_idx" ON "course_lessons" USING btree ("product_id","position");--> statement-breakpoint
CREATE INDEX "course_progress_lesson_idx" ON "course_progress" USING btree ("lesson_id");