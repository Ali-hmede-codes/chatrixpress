import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "homepage" ADD COLUMN "auto_add_sections" boolean DEFAULT true;
  ALTER TABLE "homepage_rels" ADD COLUMN "categories_id" integer;
  ALTER TABLE "homepage_rels" ADD CONSTRAINT "homepage_rels_categories_fk" FOREIGN KEY ("categories_id") REFERENCES "public"."categories"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "homepage_rels_categories_id_idx" ON "homepage_rels" USING btree ("categories_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "homepage_rels" DROP CONSTRAINT "homepage_rels_categories_fk";
  
  DROP INDEX "homepage_rels_categories_id_idx";
  ALTER TABLE "homepage" DROP COLUMN "auto_add_sections";
  ALTER TABLE "homepage_rels" DROP COLUMN "categories_id";`)
}
