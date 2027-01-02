import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "homepage_sections" ADD COLUMN "title" varchar;
  ALTER TABLE "homepage_sections" ADD COLUMN "opinion_only" boolean DEFAULT false;`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "homepage_sections" DROP COLUMN "title";
  ALTER TABLE "homepage_sections" DROP COLUMN "opinion_only";`)
}
