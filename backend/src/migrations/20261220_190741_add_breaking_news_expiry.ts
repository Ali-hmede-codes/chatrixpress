import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  // Existing rows have no per-row timestamp; use the global's last update as
  // the best available approximation so stale headlines expire immediately.
  await db.execute(sql`
   ALTER TABLE "breaking_news_items" ADD COLUMN "added_at" timestamp(3) with time zone;
  UPDATE "breaking_news_items"
  SET "added_at" = "breaking_news"."updated_at"
  FROM "breaking_news"
  WHERE "breaking_news_items"."_parent_id" = "breaking_news"."id"
    AND "breaking_news_items"."added_at" IS NULL;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "breaking_news_items" DROP COLUMN "added_at";`)
}
