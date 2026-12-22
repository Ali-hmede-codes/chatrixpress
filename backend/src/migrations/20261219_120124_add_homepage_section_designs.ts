import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_homepage_sections_layout" AS ENUM('cards', 'featureListCards', 'mixedMedia', 'pressPanels', 'videoMosaic', 'documentary', 'podcastCarousel');
  ALTER TABLE "homepage_sections" ADD COLUMN "layout" "enum_homepage_sections_layout" DEFAULT 'cards' NOT NULL;
  ALTER TABLE "homepage_sections" ADD COLUMN "side_category_one_id" integer;
  ALTER TABLE "homepage_sections" ADD COLUMN "side_category_two_id" integer;
  ALTER TABLE "homepage_sections" ADD CONSTRAINT "homepage_sections_side_category_one_id_categories_id_fk" FOREIGN KEY ("side_category_one_id") REFERENCES "public"."categories"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "homepage_sections" ADD CONSTRAINT "homepage_sections_side_category_two_id_categories_id_fk" FOREIGN KEY ("side_category_two_id") REFERENCES "public"."categories"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "homepage_sections_side_category_one_idx" ON "homepage_sections" USING btree ("side_category_one_id");
  CREATE INDEX "homepage_sections_side_category_two_idx" ON "homepage_sections" USING btree ("side_category_two_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
  ALTER TABLE "homepage_sections" DROP CONSTRAINT "homepage_sections_side_category_one_id_categories_id_fk";
  
  ALTER TABLE "homepage_sections" DROP CONSTRAINT "homepage_sections_side_category_two_id_categories_id_fk";
  
  DROP INDEX "homepage_sections_side_category_one_idx";
  DROP INDEX "homepage_sections_side_category_two_idx";
  ALTER TABLE "homepage_sections" DROP COLUMN "layout";
  ALTER TABLE "homepage_sections" DROP COLUMN "side_category_one_id";
  ALTER TABLE "homepage_sections" DROP COLUMN "side_category_two_id";
  DROP TYPE "public"."enum_homepage_sections_layout";`)
}
