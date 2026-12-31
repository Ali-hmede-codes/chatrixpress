import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

// The type is rebuilt instead of extended: a value added to an enum cannot be
// used in the same transaction, and sites on the old default move to the new design.
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "homepage" ALTER COLUMN "top_layout" DROP DEFAULT;
  ALTER TABLE "homepage" ALTER COLUMN "top_layout" SET DATA TYPE text;
  UPDATE "homepage" SET "top_layout" = 'threeColumns' WHERE "top_layout" = 'leadListCards';
  DROP TYPE "public"."enum_homepage_top_layout";
  CREATE TYPE "public"."enum_homepage_top_layout" AS ENUM('threeColumns', 'leadListCards', 'classic');
  ALTER TABLE "homepage" ALTER COLUMN "top_layout" SET DATA TYPE "public"."enum_homepage_top_layout" USING "top_layout"::"public"."enum_homepage_top_layout";
  ALTER TABLE "homepage" ALTER COLUMN "top_layout" SET DEFAULT 'threeColumns';`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "homepage" ALTER COLUMN "top_layout" DROP DEFAULT;
  ALTER TABLE "homepage" ALTER COLUMN "top_layout" SET DATA TYPE text;
  UPDATE "homepage" SET "top_layout" = 'leadListCards' WHERE "top_layout" = 'threeColumns';
  DROP TYPE "public"."enum_homepage_top_layout";
  CREATE TYPE "public"."enum_homepage_top_layout" AS ENUM('leadListCards', 'classic');
  ALTER TABLE "homepage" ALTER COLUMN "top_layout" SET DATA TYPE "public"."enum_homepage_top_layout" USING "top_layout"::"public"."enum_homepage_top_layout";
  ALTER TABLE "homepage" ALTER COLUMN "top_layout" SET DEFAULT 'leadListCards';`)
}
