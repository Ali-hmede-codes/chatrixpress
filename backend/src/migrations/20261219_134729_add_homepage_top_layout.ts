import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_homepage_top_layout" AS ENUM('leadListCards', 'classic');
  ALTER TABLE "homepage_sections" ALTER COLUMN "limit" DROP NOT NULL;
  ALTER TABLE "homepage" ADD COLUMN "top_layout" "enum_homepage_top_layout" DEFAULT 'leadListCards' NOT NULL;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "homepage_sections" ALTER COLUMN "limit" SET NOT NULL;
  ALTER TABLE "homepage" DROP COLUMN "top_layout";
  DROP TYPE "public"."enum_homepage_top_layout";`)
}
