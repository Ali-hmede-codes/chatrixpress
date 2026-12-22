import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_header_categories_position" AS ENUM('after', 'before', 'only');
  ALTER TABLE "categories" ADD COLUMN "nav_order" numeric;
  ALTER TABLE "header" ADD COLUMN "show_categories" boolean DEFAULT true;
  ALTER TABLE "header" ADD COLUMN "categories_position" "enum_header_categories_position" DEFAULT 'after';`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "categories" DROP COLUMN "nav_order";
  ALTER TABLE "header" DROP COLUMN "show_categories";
  ALTER TABLE "header" DROP COLUMN "categories_position";
  DROP TYPE "public"."enum_header_categories_position";`)
}
