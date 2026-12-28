import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "homepage" ALTER COLUMN "top_bar_source" DROP NOT NULL;
  ALTER TABLE "homepage" ADD COLUMN "top_bar_enabled" boolean DEFAULT true;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "homepage" ALTER COLUMN "top_bar_source" SET NOT NULL;
  ALTER TABLE "homepage" DROP COLUMN "top_bar_enabled";`)
}
