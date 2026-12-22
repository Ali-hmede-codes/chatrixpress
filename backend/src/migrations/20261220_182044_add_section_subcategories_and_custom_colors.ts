import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "homepage_sections" ADD COLUMN "show_subcategories" boolean DEFAULT true;
  ALTER TABLE "design_settings" ADD COLUMN "primary_color" varchar;
  ALTER TABLE "design_settings" ADD COLUMN "secondary_color" varchar;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "homepage_sections" DROP COLUMN "show_subcategories";
  ALTER TABLE "design_settings" DROP COLUMN "primary_color";
  ALTER TABLE "design_settings" DROP COLUMN "secondary_color";`)
}
