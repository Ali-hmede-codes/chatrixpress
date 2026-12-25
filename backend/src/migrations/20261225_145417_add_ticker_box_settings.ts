import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_homepage_ticker_style" AS ENUM('timeline', 'box', 'simple');
  CREATE TYPE "public"."enum_homepage_ticker_order" AS ENUM('breakingFirst', 'newestFirst');
  ALTER TABLE "homepage" ALTER COLUMN "ticker_source" DROP NOT NULL;
  ALTER TABLE "homepage" ADD COLUMN "ticker_enabled" boolean DEFAULT true;
  ALTER TABLE "homepage" ADD COLUMN "ticker_title" varchar DEFAULT 'على مدار الساعة';
  ALTER TABLE "homepage" ADD COLUMN "ticker_style" "enum_homepage_ticker_style" DEFAULT 'timeline';
  ALTER TABLE "homepage" ADD COLUMN "ticker_order" "enum_homepage_ticker_order" DEFAULT 'breakingFirst';
  ALTER TABLE "homepage" ADD COLUMN "ticker_limit" numeric DEFAULT 8;
  ALTER TABLE "homepage" ADD COLUMN "ticker_highlight_breaking" boolean DEFAULT true;
  ALTER TABLE "homepage" ADD COLUMN "ticker_show_time" boolean DEFAULT true;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "homepage" ALTER COLUMN "ticker_source" SET NOT NULL;
  ALTER TABLE "homepage" DROP COLUMN "ticker_enabled";
  ALTER TABLE "homepage" DROP COLUMN "ticker_title";
  ALTER TABLE "homepage" DROP COLUMN "ticker_style";
  ALTER TABLE "homepage" DROP COLUMN "ticker_order";
  ALTER TABLE "homepage" DROP COLUMN "ticker_limit";
  ALTER TABLE "homepage" DROP COLUMN "ticker_highlight_breaking";
  ALTER TABLE "homepage" DROP COLUMN "ticker_show_time";
  DROP TYPE "public"."enum_homepage_ticker_style";
  DROP TYPE "public"."enum_homepage_ticker_order";`)
}
