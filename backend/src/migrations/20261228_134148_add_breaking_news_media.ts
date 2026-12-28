import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "breaking_news_items" ADD COLUMN "breaking" boolean DEFAULT true;
  ALTER TABLE "breaking_news_items" ADD COLUMN "image_id" integer;
  ALTER TABLE "breaking_news_items" ADD COLUMN "video_id" integer;
  ALTER TABLE "breaking_news_items" ADD CONSTRAINT "breaking_news_items_image_id_media_id_fk" FOREIGN KEY ("image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "breaking_news_items" ADD CONSTRAINT "breaking_news_items_video_id_videos_id_fk" FOREIGN KEY ("video_id") REFERENCES "public"."videos"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "breaking_news_items_image_idx" ON "breaking_news_items" USING btree ("image_id");
  CREATE INDEX "breaking_news_items_video_idx" ON "breaking_news_items" USING btree ("video_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "breaking_news_items" DROP CONSTRAINT "breaking_news_items_image_id_media_id_fk";
  
  ALTER TABLE "breaking_news_items" DROP CONSTRAINT "breaking_news_items_video_id_videos_id_fk";
  
  DROP INDEX "breaking_news_items_image_idx";
  DROP INDEX "breaking_news_items_video_idx";
  ALTER TABLE "breaking_news_items" DROP COLUMN "breaking";
  ALTER TABLE "breaking_news_items" DROP COLUMN "image_id";
  ALTER TABLE "breaking_news_items" DROP COLUMN "video_id";`)
}
