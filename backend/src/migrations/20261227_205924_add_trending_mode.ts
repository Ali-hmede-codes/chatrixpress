import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_homepage_trending_mode" AS ENUM('mixed', 'auto', 'manual');
  ALTER TABLE "homepage" ADD COLUMN "trending_mode" "enum_homepage_trending_mode" DEFAULT 'mixed' NOT NULL;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "homepage" DROP COLUMN "trending_mode";
  DROP TYPE "public"."enum_homepage_trending_mode";`)
}
