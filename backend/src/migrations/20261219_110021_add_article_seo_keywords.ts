import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "articles" ADD COLUMN "meta_keywords" varchar;
  ALTER TABLE "_articles_v" ADD COLUMN "version_meta_keywords" varchar;
  ALTER TABLE "pages" ADD COLUMN "meta_keywords" varchar;
  ALTER TABLE "_pages_v" ADD COLUMN "version_meta_keywords" varchar;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "articles" DROP COLUMN "meta_keywords";
  ALTER TABLE "_articles_v" DROP COLUMN "version_meta_keywords";
  ALTER TABLE "pages" DROP COLUMN "meta_keywords";
  ALTER TABLE "_pages_v" DROP COLUMN "version_meta_keywords";`)
}
