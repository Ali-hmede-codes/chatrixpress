import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "breaking_news_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"headline" varchar NOT NULL,
  	"url" varchar
  );
  
  CREATE TABLE "breaking_news" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  CREATE TABLE "news_ticker_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"headline" varchar NOT NULL,
  	"url" varchar
  );
  
  CREATE TABLE "news_ticker" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  ALTER TABLE "breaking_news_items" ADD CONSTRAINT "breaking_news_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."breaking_news"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "news_ticker_items" ADD CONSTRAINT "news_ticker_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."news_ticker"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "breaking_news_items_order_idx" ON "breaking_news_items" USING btree ("_order");
  CREATE INDEX "breaking_news_items_parent_id_idx" ON "breaking_news_items" USING btree ("_parent_id");
  CREATE INDEX "news_ticker_items_order_idx" ON "news_ticker_items" USING btree ("_order");
  CREATE INDEX "news_ticker_items_parent_id_idx" ON "news_ticker_items" USING btree ("_parent_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "breaking_news_items" CASCADE;
  DROP TABLE "breaking_news" CASCADE;
  DROP TABLE "news_ticker_items" CASCADE;
  DROP TABLE "news_ticker" CASCADE;`)
}
