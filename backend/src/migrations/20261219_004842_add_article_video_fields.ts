import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "articles" ADD COLUMN "video_url" varchar;
  ALTER TABLE "articles" ADD COLUMN "video_title" varchar;
  ALTER TABLE "_articles_v" ADD COLUMN "version_video_url" varchar;
  ALTER TABLE "_articles_v" ADD COLUMN "version_video_title" varchar;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "articles" DROP COLUMN "video_url";
  ALTER TABLE "articles" DROP COLUMN "video_title";
  ALTER TABLE "_articles_v" DROP COLUMN "version_video_url";
  ALTER TABLE "_articles_v" DROP COLUMN "version_video_title";`)
}
