import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

// The new values are not used here: Postgres allows that only after the commit.
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TYPE "public"."enum_homepage_sections_layout" ADD VALUE 'storyCards';
  ALTER TYPE "public"."enum_homepage_sections_layout" ADD VALUE 'storySlider';
  ALTER TYPE "public"."enum_homepage_sections_layout" ADD VALUE 'cardSlider';
  ALTER TYPE "public"."enum_homepage_sections_layout" ADD VALUE 'specialFile';
  ALTER TYPE "public"."enum_homepage_sections_layout" ADD VALUE 'opinion';
  ALTER TYPE "public"."enum_homepage_sections_layout" ADD VALUE 'storyRows';
  ALTER TYPE "public"."enum_homepage_sections_layout" ADD VALUE 'longReads';
  ALTER TYPE "public"."enum_homepage_sections_layout" ADD VALUE 'videoStage';
  ALTER TYPE "public"."enum_homepage_sections_layout" ADD VALUE 'numberedList';
  ALTER TYPE "public"."enum_homepage_sections_layout" ADD VALUE 'newsGrid';`)
}

// Sections that use one of the new designs go back to the default one.
export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "homepage_sections" ALTER COLUMN "layout" SET DATA TYPE text;
  ALTER TABLE "homepage_sections" ALTER COLUMN "layout" SET DEFAULT 'cards'::text;
  UPDATE "homepage_sections" SET "layout" = 'cards' WHERE "layout" IN ('storyCards', 'storySlider', 'cardSlider', 'specialFile', 'opinion', 'storyRows', 'longReads', 'videoStage', 'numberedList', 'newsGrid');
  DROP TYPE "public"."enum_homepage_sections_layout";
  CREATE TYPE "public"."enum_homepage_sections_layout" AS ENUM('cards', 'featureListCards', 'mixedMedia', 'pressPanels', 'videoMosaic', 'documentary', 'podcastCarousel');
  ALTER TABLE "homepage_sections" ALTER COLUMN "layout" SET DEFAULT 'cards'::"public"."enum_homepage_sections_layout";
  ALTER TABLE "homepage_sections" ALTER COLUMN "layout" SET DATA TYPE "public"."enum_homepage_sections_layout" USING "layout"::"public"."enum_homepage_sections_layout";`)
}
