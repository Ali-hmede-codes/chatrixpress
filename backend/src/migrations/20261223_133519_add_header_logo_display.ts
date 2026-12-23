import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_header_logo_aspect_ratio" AS ENUM('original', '1:1', '4:3', '16:9');
  ALTER TABLE "header" ADD COLUMN "show_site_name" boolean DEFAULT true;
  ALTER TABLE "header" ADD COLUMN "logo_aspect_ratio" "enum_header_logo_aspect_ratio" DEFAULT 'original';`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "header" DROP COLUMN "show_site_name";
  ALTER TABLE "header" DROP COLUMN "logo_aspect_ratio";
  DROP TYPE "public"."enum_header_logo_aspect_ratio";`)
}
