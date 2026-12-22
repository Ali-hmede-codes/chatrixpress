import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  // The top lead is automatic now; remove obsolete manual picks as well as the
  // scalar main-story column. Stale relationship rows are otherwise unread.
  await db.execute(sql`
   ALTER TABLE "homepage" DROP CONSTRAINT "homepage_main_story_id_articles_id_fk";
  
  DROP INDEX "homepage_main_story_idx";
  ALTER TABLE "homepage" DROP COLUMN "main_story_id";
  DELETE FROM "homepage_rels" WHERE "path" = 'secondaryStories';`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "homepage" ADD COLUMN "main_story_id" integer;
  ALTER TABLE "homepage" ADD CONSTRAINT "homepage_main_story_id_articles_id_fk" FOREIGN KEY ("main_story_id") REFERENCES "public"."articles"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "homepage_main_story_idx" ON "homepage" USING btree ("main_story_id");`)
}
