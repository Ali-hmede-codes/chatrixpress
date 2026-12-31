import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_news_briefs_trigger" AS ENUM('auto', 'manual');
  CREATE TYPE "public"."enum_news_brief_interval" AS ENUM('1', '2', '3', '4', '6', '8', '12');
  CREATE TYPE "public"."enum_news_brief_position" AS ENUM('top', 'afterTop', 'afterTrending', 'afterSection', 'bottom');
  ALTER TYPE "public"."enum_webhook_deliveries_event" ADD VALUE 'news_brief.created';
  ALTER TYPE "public"."enum_payload_jobs_log_task_slug" ADD VALUE 'buildNewsBrief' BEFORE 'deliverWebhook';
  ALTER TYPE "public"."enum_payload_jobs_task_slug" ADD VALUE 'buildNewsBrief' BEFORE 'deliverWebhook';
  CREATE TABLE "news_briefs" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"trigger" "enum_news_briefs_trigger" NOT NULL,
  	"count" numeric NOT NULL,
  	"items" jsonb NOT NULL,
  	"source_ids" jsonb NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "news_brief" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"enabled" boolean DEFAULT false,
  	"interval" "enum_news_brief_interval" DEFAULT '4' NOT NULL,
  	"max_items" numeric DEFAULT 10 NOT NULL,
  	"position" "enum_news_brief_position" DEFAULT 'afterTop' NOT NULL,
  	"after_category_id" integer,
  	"send_webhook" boolean DEFAULT false,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  CREATE TABLE "news_brief_texts" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"text" varchar
  );
  
  ALTER TABLE "webhooks" ADD COLUMN "send_news_brief" boolean DEFAULT true;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "news_briefs_id" integer;
  ALTER TABLE "news_brief" ADD CONSTRAINT "news_brief_after_category_id_categories_id_fk" FOREIGN KEY ("after_category_id") REFERENCES "public"."categories"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "news_brief_texts" ADD CONSTRAINT "news_brief_texts_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."news_brief"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "news_briefs_count_idx" ON "news_briefs" USING btree ("count");
  CREATE INDEX "news_briefs_updated_at_idx" ON "news_briefs" USING btree ("updated_at");
  CREATE INDEX "news_briefs_created_at_idx" ON "news_briefs" USING btree ("created_at");
  CREATE INDEX "news_brief_after_category_idx" ON "news_brief" USING btree ("after_category_id");
  CREATE INDEX "news_brief_texts_order_parent" ON "news_brief_texts" USING btree ("order","parent_id");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_news_briefs_fk" FOREIGN KEY ("news_briefs_id") REFERENCES "public"."news_briefs"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_news_briefs_id_idx" ON "payload_locked_documents_rels" USING btree ("news_briefs_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "news_briefs" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "news_brief" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "news_brief_texts" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "news_briefs" CASCADE;
  DROP TABLE "news_brief" CASCADE;
  DROP TABLE "news_brief_texts" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_news_briefs_fk";
  
  ALTER TABLE "webhook_deliveries" ALTER COLUMN "event" SET DATA TYPE text;
  DROP TYPE "public"."enum_webhook_deliveries_event";
  CREATE TYPE "public"."enum_webhook_deliveries_event" AS ENUM('breaking_news.created', 'article.published');
  ALTER TABLE "webhook_deliveries" ALTER COLUMN "event" SET DATA TYPE "public"."enum_webhook_deliveries_event" USING "event"::"public"."enum_webhook_deliveries_event";
  ALTER TABLE "payload_jobs_log" ALTER COLUMN "task_slug" SET DATA TYPE text;
  DROP TYPE "public"."enum_payload_jobs_log_task_slug";
  CREATE TYPE "public"."enum_payload_jobs_log_task_slug" AS ENUM('inline', 'pruneExpiredBreakingNews', 'deliverWebhook', 'pruneWebhookDeliveries', 'schedulePublish');
  ALTER TABLE "payload_jobs_log" ALTER COLUMN "task_slug" SET DATA TYPE "public"."enum_payload_jobs_log_task_slug" USING "task_slug"::"public"."enum_payload_jobs_log_task_slug";
  ALTER TABLE "payload_jobs" ALTER COLUMN "task_slug" SET DATA TYPE text;
  DROP TYPE "public"."enum_payload_jobs_task_slug";
  CREATE TYPE "public"."enum_payload_jobs_task_slug" AS ENUM('inline', 'pruneExpiredBreakingNews', 'deliverWebhook', 'pruneWebhookDeliveries', 'schedulePublish');
  ALTER TABLE "payload_jobs" ALTER COLUMN "task_slug" SET DATA TYPE "public"."enum_payload_jobs_task_slug" USING "task_slug"::"public"."enum_payload_jobs_task_slug";
  DROP INDEX "payload_locked_documents_rels_news_briefs_id_idx";
  ALTER TABLE "webhooks" DROP COLUMN "send_news_brief";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "news_briefs_id";
  DROP TYPE "public"."enum_news_briefs_trigger";
  DROP TYPE "public"."enum_news_brief_interval";
  DROP TYPE "public"."enum_news_brief_position";`)
}
