import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_campaigns_positions" AS ENUM('home_top', 'home_after_top', 'home_sections_1', 'home_sections_2', 'home_bottom', 'article_top', 'article_before_body', 'article_in_body_1', 'article_in_body_2', 'article_after_body', 'article_rail', 'article_bottom');
  CREATE TYPE "public"."enum_monetization_network_positions" AS ENUM('home_top', 'home_after_top', 'home_sections_1', 'home_sections_2', 'home_bottom', 'article_top', 'article_before_body', 'article_in_body_1', 'article_in_body_2', 'article_after_body', 'article_rail', 'article_bottom');
  CREATE TYPE "public"."enum_monetization_adsense_units_position" AS ENUM('home_top', 'home_after_top', 'home_sections_1', 'home_sections_2', 'home_bottom', 'article_top', 'article_before_body', 'article_in_body_1', 'article_in_body_2', 'article_after_body', 'article_rail', 'article_bottom');
  CREATE TYPE "public"."enum_monetization_optad_units_position" AS ENUM('home_top', 'home_after_top', 'home_sections_1', 'home_sections_2', 'home_bottom', 'article_top', 'article_before_body', 'article_in_body_1', 'article_in_body_2', 'article_after_body', 'article_rail', 'article_bottom');
  CREATE TYPE "public"."enum_monetization_network" AS ENUM('none', 'adsense', 'optad360');
  CREATE TABLE "campaigns_positions" (
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"value" "enum_campaigns_positions",
  	"id" serial PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "campaigns" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"url" varchar NOT NULL,
  	"image_id" integer NOT NULL,
  	"mobile_image_id" integer,
  	"start_at" timestamp(3) with time zone NOT NULL,
  	"end_at" timestamp(3) with time zone NOT NULL,
  	"enabled" boolean DEFAULT true,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "campaign_images" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"url" varchar,
  	"thumbnail_u_r_l" varchar,
  	"filename" varchar,
  	"mime_type" varchar,
  	"filesize" numeric,
  	"width" numeric,
  	"height" numeric
  );
  
  CREATE TABLE "monetization_network_positions" (
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"value" "enum_monetization_network_positions",
  	"id" serial PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "monetization_adsense_units" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"position" "enum_monetization_adsense_units_position",
  	"slot" varchar
  );
  
  CREATE TABLE "monetization_optad_units" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"position" "enum_monetization_optad_units_position",
  	"code" varchar
  );
  
  CREATE TABLE "monetization" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"ads_enabled" boolean DEFAULT true,
  	"network" "enum_monetization_network" DEFAULT 'none' NOT NULL,
  	"adsense_client" varchar,
  	"adsense_slot" varchar,
  	"optad_script" varchar,
  	"optad_cmp_script" varchar,
  	"ads_txt" varchar,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "campaigns_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "campaign_images_id" integer;
  ALTER TABLE "campaigns_positions" ADD CONSTRAINT "campaigns_positions_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."campaigns"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "campaigns" ADD CONSTRAINT "campaigns_image_id_campaign_images_id_fk" FOREIGN KEY ("image_id") REFERENCES "public"."campaign_images"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "campaigns" ADD CONSTRAINT "campaigns_mobile_image_id_campaign_images_id_fk" FOREIGN KEY ("mobile_image_id") REFERENCES "public"."campaign_images"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "monetization_network_positions" ADD CONSTRAINT "monetization_network_positions_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."monetization"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "monetization_adsense_units" ADD CONSTRAINT "monetization_adsense_units_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."monetization"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "monetization_optad_units" ADD CONSTRAINT "monetization_optad_units_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."monetization"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "campaigns_positions_order_idx" ON "campaigns_positions" USING btree ("order");
  CREATE INDEX "campaigns_positions_parent_idx" ON "campaigns_positions" USING btree ("parent_id");
  CREATE INDEX "campaigns_image_idx" ON "campaigns" USING btree ("image_id");
  CREATE INDEX "campaigns_mobile_image_idx" ON "campaigns" USING btree ("mobile_image_id");
  CREATE INDEX "campaigns_start_at_idx" ON "campaigns" USING btree ("start_at");
  CREATE INDEX "campaigns_end_at_idx" ON "campaigns" USING btree ("end_at");
  CREATE INDEX "campaigns_updated_at_idx" ON "campaigns" USING btree ("updated_at");
  CREATE INDEX "campaigns_created_at_idx" ON "campaigns" USING btree ("created_at");
  CREATE INDEX "campaign_images_updated_at_idx" ON "campaign_images" USING btree ("updated_at");
  CREATE INDEX "campaign_images_created_at_idx" ON "campaign_images" USING btree ("created_at");
  CREATE UNIQUE INDEX "campaign_images_filename_idx" ON "campaign_images" USING btree ("filename");
  CREATE INDEX "monetization_network_positions_order_idx" ON "monetization_network_positions" USING btree ("order");
  CREATE INDEX "monetization_network_positions_parent_idx" ON "monetization_network_positions" USING btree ("parent_id");
  CREATE INDEX "monetization_adsense_units_order_idx" ON "monetization_adsense_units" USING btree ("_order");
  CREATE INDEX "monetization_adsense_units_parent_id_idx" ON "monetization_adsense_units" USING btree ("_parent_id");
  CREATE INDEX "monetization_optad_units_order_idx" ON "monetization_optad_units" USING btree ("_order");
  CREATE INDEX "monetization_optad_units_parent_id_idx" ON "monetization_optad_units" USING btree ("_parent_id");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_campaigns_fk" FOREIGN KEY ("campaigns_id") REFERENCES "public"."campaigns"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_campaign_images_fk" FOREIGN KEY ("campaign_images_id") REFERENCES "public"."campaign_images"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_campaigns_id_idx" ON "payload_locked_documents_rels" USING btree ("campaigns_id");
  CREATE INDEX "payload_locked_documents_rels_campaign_images_id_idx" ON "payload_locked_documents_rels" USING btree ("campaign_images_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "campaigns_positions" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "campaigns" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "campaign_images" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "monetization_network_positions" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "monetization_adsense_units" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "monetization_optad_units" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "monetization" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "campaigns_positions" CASCADE;
  DROP TABLE "campaigns" CASCADE;
  DROP TABLE "campaign_images" CASCADE;
  DROP TABLE "monetization_network_positions" CASCADE;
  DROP TABLE "monetization_adsense_units" CASCADE;
  DROP TABLE "monetization_optad_units" CASCADE;
  DROP TABLE "monetization" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_campaigns_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_campaign_images_fk";
  
  DROP INDEX "payload_locked_documents_rels_campaigns_id_idx";
  DROP INDEX "payload_locked_documents_rels_campaign_images_id_idx";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "campaigns_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "campaign_images_id";
  DROP TYPE "public"."enum_campaigns_positions";
  DROP TYPE "public"."enum_monetization_network_positions";
  DROP TYPE "public"."enum_monetization_adsense_units_position";
  DROP TYPE "public"."enum_monetization_optad_units_position";
  DROP TYPE "public"."enum_monetization_network";`)
}
