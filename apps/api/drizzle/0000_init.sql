CREATE TYPE "public"."cleaning_level" AS ENUM('none', 'light', 'standard', 'full');--> statement-breakpoint
CREATE TYPE "public"."cleaning_status" AS ENUM('scheduled', 'completed', 'failed');--> statement-breakpoint
CREATE TYPE "public"."inspection_type" AS ENUM('SIRE', 'CDI', 'PSC', 'class_survey', 'internal');--> statement-breakpoint
CREATE TYPE "public"."manifest_status" AS ENUM('draft', 'issued', 'void');--> statement-breakpoint
CREATE TYPE "public"."order_priority" AS ENUM('low', 'normal', 'high');--> statement-breakpoint
CREATE TYPE "public"."order_status" AS ENUM('open', 'planned', 'loaded', 'delivered', 'cancelled');--> statement-breakpoint
CREATE TYPE "public"."port_call_purpose" AS ENUM('load', 'discharge', 'load_discharge', 'bunkering', 'cleaning');--> statement-breakpoint
CREATE TYPE "public"."tank_side" AS ENUM('port', 'starboard');--> statement-breakpoint
CREATE TYPE "public"."user_role" AS ENUM('admin', 'planner', 'operations', 'commercial', 'viewer');--> statement-breakpoint
CREATE TYPE "public"."vessel_status" AS ENUM('active', 'drydock', 'laid_up', 'sold');--> statement-breakpoint
CREATE TYPE "public"."voyage_status" AS ENUM('planned', 'in_progress', 'completed', 'cancelled');--> statement-breakpoint
CREATE TABLE "activity_log" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer,
	"entity_type" text NOT NULL,
	"entity_id" text NOT NULL,
	"action" text NOT NULL,
	"summary" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "adjacency_rules" (
	"category_a" text NOT NULL,
	"category_b" text NOT NULL,
	"can_be_adjacent" boolean NOT NULL,
	"reason" text NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "adjacency_rules_category_a_category_b_pk" PRIMARY KEY("category_a","category_b")
);
--> statement-breakpoint
CREATE TABLE "cargo_categories" (
	"code" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"edible" boolean DEFAULT false NOT NULL,
	"description" text NOT NULL,
	"colour" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "cargo_orders" (
	"id" serial PRIMARY KEY NOT NULL,
	"reference" text NOT NULL,
	"customer_id" integer NOT NULL,
	"product_id" integer NOT NULL,
	"volume_m3" integer NOT NULL,
	"freight_rate_usd_per_m3" numeric(8, 2) NOT NULL,
	"load_port_id" integer NOT NULL,
	"discharge_port_id" integer NOT NULL,
	"laycan_start" date NOT NULL,
	"laycan_end" date NOT NULL,
	"status" "order_status" DEFAULT 'open' NOT NULL,
	"priority" "order_priority" DEFAULT 'normal' NOT NULL,
	"voyage_id" integer,
	"notes" text,
	"created_by_id" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "cargo_orders_reference_unique" UNIQUE("reference")
);
--> statement-breakpoint
CREATE TABLE "coatings" (
	"code" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"description" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "compatibility_rules" (
	"previous_category" text NOT NULL,
	"next_category" text NOT NULL,
	"allowed" boolean NOT NULL,
	"cleaning_level" "cleaning_level" NOT NULL,
	"cleaning_cost_usd" integer NOT NULL,
	"cleaning_hours" integer NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "compatibility_rules_previous_category_next_category_pk" PRIMARY KEY("previous_category","next_category")
);
--> statement-breakpoint
CREATE TABLE "customers" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"country" text NOT NULL,
	"segment" text NOT NULL,
	"contact_name" text NOT NULL,
	"contact_email" text NOT NULL,
	"phone" text NOT NULL,
	"payment_terms_days" integer NOT NULL,
	"credit_limit_usd" integer NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "customers_name_unique" UNIQUE("name")
);
--> statement-breakpoint
CREATE TABLE "inspections" (
	"id" serial PRIMARY KEY NOT NULL,
	"vessel_id" text NOT NULL,
	"type" "inspection_type" NOT NULL,
	"port_id" integer,
	"inspected_on" date NOT NULL,
	"inspector" text NOT NULL,
	"observations" integer NOT NULL,
	"detained" boolean DEFAULT false NOT NULL,
	"summary" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "manifest_lines" (
	"id" serial PRIMARY KEY NOT NULL,
	"manifest_id" integer NOT NULL,
	"cargo_order_id" integer NOT NULL,
	"tank_id" text NOT NULL,
	"volume_m3" integer NOT NULL,
	"bill_of_lading" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "manifests" (
	"id" serial PRIMARY KEY NOT NULL,
	"reference" text NOT NULL,
	"voyage_id" integer NOT NULL,
	"port_call_id" integer NOT NULL,
	"status" "manifest_status" DEFAULT 'draft' NOT NULL,
	"issued_at" timestamp with time zone,
	"issued_by_id" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "manifests_reference_unique" UNIQUE("reference")
);
--> statement-breakpoint
CREATE TABLE "port_calls" (
	"id" serial PRIMARY KEY NOT NULL,
	"voyage_id" integer NOT NULL,
	"port_id" integer NOT NULL,
	"terminal_id" integer,
	"sequence" integer NOT NULL,
	"purpose" "port_call_purpose" NOT NULL,
	"eta" timestamp with time zone NOT NULL,
	"etd" timestamp with time zone NOT NULL,
	"ata" timestamp with time zone,
	"atd" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "ports" (
	"id" serial PRIMARY KEY NOT NULL,
	"unlocode" text NOT NULL,
	"name" text NOT NULL,
	"country" text NOT NULL,
	"country_code" text NOT NULL,
	"region" text NOT NULL,
	"timezone" text NOT NULL,
	"latitude" double precision NOT NULL,
	"longitude" double precision NOT NULL,
	"max_draft_m" numeric(5, 2) NOT NULL,
	"has_cleaning_facility" boolean DEFAULT false NOT NULL,
	"notes" text,
	CONSTRAINT "ports_unlocode_unique" UNIQUE("unlocode")
);
--> statement-breakpoint
CREATE TABLE "products" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"category_code" text NOT NULL,
	"un_number" text,
	"imo_ship_type" integer,
	"marpol_category" text,
	"specific_gravity" numeric(5, 3) NOT NULL,
	"flash_point_c" integer,
	"needs_heating" boolean DEFAULT false NOT NULL,
	"heat_sensitive" boolean DEFAULT false NOT NULL,
	"min_temp_c" integer,
	"max_temp_c" integer,
	"allowed_coatings" text[] NOT NULL,
	"description" text,
	CONSTRAINT "products_name_unique" UNIQUE("name")
);
--> statement-breakpoint
CREATE TABLE "tank_adjacency" (
	"tank_id" text NOT NULL,
	"adjacent_tank_id" text NOT NULL,
	CONSTRAINT "tank_adjacency_tank_id_adjacent_tank_id_pk" PRIMARY KEY("tank_id","adjacent_tank_id")
);
--> statement-breakpoint
CREATE TABLE "tank_cargo_history" (
	"id" serial PRIMARY KEY NOT NULL,
	"tank_id" text NOT NULL,
	"voyage_id" integer,
	"cargo_order_id" integer,
	"product_id" integer NOT NULL,
	"category_code" text NOT NULL,
	"volume_m3" integer NOT NULL,
	"loaded_at" timestamp with time zone NOT NULL,
	"discharged_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "tank_cleanings" (
	"id" serial PRIMARY KEY NOT NULL,
	"tank_id" text NOT NULL,
	"voyage_id" integer,
	"port_id" integer,
	"from_category" text NOT NULL,
	"to_category" text NOT NULL,
	"level" "cleaning_level" NOT NULL,
	"cost_usd" integer NOT NULL,
	"hours" integer NOT NULL,
	"status" "cleaning_status" NOT NULL,
	"performed_at" timestamp with time zone NOT NULL,
	"surveyor" text,
	"notes" text
);
--> statement-breakpoint
CREATE TABLE "tanks" (
	"id" text PRIMARY KEY NOT NULL,
	"vessel_id" text NOT NULL,
	"code" text NOT NULL,
	"row" integer NOT NULL,
	"side" "tank_side" NOT NULL,
	"capacity_m3" integer NOT NULL,
	"coating_code" text NOT NULL,
	"heating_available" boolean DEFAULT false NOT NULL,
	"in_service" boolean DEFAULT true NOT NULL,
	"out_of_service_reason" text
);
--> statement-breakpoint
CREATE TABLE "terminals" (
	"id" serial PRIMARY KEY NOT NULL,
	"port_id" integer NOT NULL,
	"name" text NOT NULL,
	"operator" text NOT NULL,
	"berths" integer NOT NULL,
	"max_loa_m" integer NOT NULL,
	"categories_handled" text[] NOT NULL
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" serial PRIMARY KEY NOT NULL,
	"email" text NOT NULL,
	"name" text NOT NULL,
	"role" "user_role" DEFAULT 'viewer' NOT NULL,
	"password_hash" text NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"last_login_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "users_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "vessel_certificates" (
	"id" serial PRIMARY KEY NOT NULL,
	"vessel_id" text NOT NULL,
	"type" text NOT NULL,
	"issued_by" text NOT NULL,
	"issued_on" date NOT NULL,
	"expires_on" date NOT NULL,
	"reference" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "vessels" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"imo_number" text NOT NULL,
	"flag" text NOT NULL,
	"built_year" integer NOT NULL,
	"shipyard" text NOT NULL,
	"dwt" integer NOT NULL,
	"loa_m" numeric(6, 2) NOT NULL,
	"beam_m" numeric(5, 2) NOT NULL,
	"draft_m" numeric(5, 2) NOT NULL,
	"ice_class" text,
	"status" "vessel_status" DEFAULT 'active' NOT NULL,
	"home_port_id" integer,
	"manager" text NOT NULL,
	"captain" text NOT NULL,
	"crew_count" integer NOT NULL,
	CONSTRAINT "vessels_imo_number_unique" UNIQUE("imo_number")
);
--> statement-breakpoint
CREATE TABLE "voyages" (
	"id" serial PRIMARY KEY NOT NULL,
	"vessel_id" text NOT NULL,
	"voyage_number" text NOT NULL,
	"status" "voyage_status" DEFAULT 'planned' NOT NULL,
	"start_date" date NOT NULL,
	"end_date" date NOT NULL,
	"notes" text,
	CONSTRAINT "voyages_voyage_number_unique" UNIQUE("voyage_number")
);
--> statement-breakpoint
ALTER TABLE "activity_log" ADD CONSTRAINT "activity_log_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "adjacency_rules" ADD CONSTRAINT "adjacency_rules_category_a_cargo_categories_code_fk" FOREIGN KEY ("category_a") REFERENCES "public"."cargo_categories"("code") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "adjacency_rules" ADD CONSTRAINT "adjacency_rules_category_b_cargo_categories_code_fk" FOREIGN KEY ("category_b") REFERENCES "public"."cargo_categories"("code") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cargo_orders" ADD CONSTRAINT "cargo_orders_customer_id_customers_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."customers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cargo_orders" ADD CONSTRAINT "cargo_orders_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cargo_orders" ADD CONSTRAINT "cargo_orders_load_port_id_ports_id_fk" FOREIGN KEY ("load_port_id") REFERENCES "public"."ports"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cargo_orders" ADD CONSTRAINT "cargo_orders_discharge_port_id_ports_id_fk" FOREIGN KEY ("discharge_port_id") REFERENCES "public"."ports"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cargo_orders" ADD CONSTRAINT "cargo_orders_voyage_id_voyages_id_fk" FOREIGN KEY ("voyage_id") REFERENCES "public"."voyages"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cargo_orders" ADD CONSTRAINT "cargo_orders_created_by_id_users_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "compatibility_rules" ADD CONSTRAINT "compatibility_rules_previous_category_cargo_categories_code_fk" FOREIGN KEY ("previous_category") REFERENCES "public"."cargo_categories"("code") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "compatibility_rules" ADD CONSTRAINT "compatibility_rules_next_category_cargo_categories_code_fk" FOREIGN KEY ("next_category") REFERENCES "public"."cargo_categories"("code") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inspections" ADD CONSTRAINT "inspections_vessel_id_vessels_id_fk" FOREIGN KEY ("vessel_id") REFERENCES "public"."vessels"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inspections" ADD CONSTRAINT "inspections_port_id_ports_id_fk" FOREIGN KEY ("port_id") REFERENCES "public"."ports"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "manifest_lines" ADD CONSTRAINT "manifest_lines_manifest_id_manifests_id_fk" FOREIGN KEY ("manifest_id") REFERENCES "public"."manifests"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "manifest_lines" ADD CONSTRAINT "manifest_lines_cargo_order_id_cargo_orders_id_fk" FOREIGN KEY ("cargo_order_id") REFERENCES "public"."cargo_orders"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "manifest_lines" ADD CONSTRAINT "manifest_lines_tank_id_tanks_id_fk" FOREIGN KEY ("tank_id") REFERENCES "public"."tanks"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "manifests" ADD CONSTRAINT "manifests_voyage_id_voyages_id_fk" FOREIGN KEY ("voyage_id") REFERENCES "public"."voyages"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "manifests" ADD CONSTRAINT "manifests_port_call_id_port_calls_id_fk" FOREIGN KEY ("port_call_id") REFERENCES "public"."port_calls"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "manifests" ADD CONSTRAINT "manifests_issued_by_id_users_id_fk" FOREIGN KEY ("issued_by_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "port_calls" ADD CONSTRAINT "port_calls_voyage_id_voyages_id_fk" FOREIGN KEY ("voyage_id") REFERENCES "public"."voyages"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "port_calls" ADD CONSTRAINT "port_calls_port_id_ports_id_fk" FOREIGN KEY ("port_id") REFERENCES "public"."ports"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "port_calls" ADD CONSTRAINT "port_calls_terminal_id_terminals_id_fk" FOREIGN KEY ("terminal_id") REFERENCES "public"."terminals"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "products" ADD CONSTRAINT "products_category_code_cargo_categories_code_fk" FOREIGN KEY ("category_code") REFERENCES "public"."cargo_categories"("code") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tank_adjacency" ADD CONSTRAINT "tank_adjacency_tank_id_tanks_id_fk" FOREIGN KEY ("tank_id") REFERENCES "public"."tanks"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tank_adjacency" ADD CONSTRAINT "tank_adjacency_adjacent_tank_id_tanks_id_fk" FOREIGN KEY ("adjacent_tank_id") REFERENCES "public"."tanks"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tank_cargo_history" ADD CONSTRAINT "tank_cargo_history_tank_id_tanks_id_fk" FOREIGN KEY ("tank_id") REFERENCES "public"."tanks"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tank_cargo_history" ADD CONSTRAINT "tank_cargo_history_voyage_id_voyages_id_fk" FOREIGN KEY ("voyage_id") REFERENCES "public"."voyages"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tank_cargo_history" ADD CONSTRAINT "tank_cargo_history_cargo_order_id_cargo_orders_id_fk" FOREIGN KEY ("cargo_order_id") REFERENCES "public"."cargo_orders"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tank_cargo_history" ADD CONSTRAINT "tank_cargo_history_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tank_cargo_history" ADD CONSTRAINT "tank_cargo_history_category_code_cargo_categories_code_fk" FOREIGN KEY ("category_code") REFERENCES "public"."cargo_categories"("code") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tank_cleanings" ADD CONSTRAINT "tank_cleanings_tank_id_tanks_id_fk" FOREIGN KEY ("tank_id") REFERENCES "public"."tanks"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tank_cleanings" ADD CONSTRAINT "tank_cleanings_voyage_id_voyages_id_fk" FOREIGN KEY ("voyage_id") REFERENCES "public"."voyages"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tank_cleanings" ADD CONSTRAINT "tank_cleanings_port_id_ports_id_fk" FOREIGN KEY ("port_id") REFERENCES "public"."ports"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tank_cleanings" ADD CONSTRAINT "tank_cleanings_from_category_cargo_categories_code_fk" FOREIGN KEY ("from_category") REFERENCES "public"."cargo_categories"("code") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tank_cleanings" ADD CONSTRAINT "tank_cleanings_to_category_cargo_categories_code_fk" FOREIGN KEY ("to_category") REFERENCES "public"."cargo_categories"("code") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tanks" ADD CONSTRAINT "tanks_vessel_id_vessels_id_fk" FOREIGN KEY ("vessel_id") REFERENCES "public"."vessels"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tanks" ADD CONSTRAINT "tanks_coating_code_coatings_code_fk" FOREIGN KEY ("coating_code") REFERENCES "public"."coatings"("code") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "terminals" ADD CONSTRAINT "terminals_port_id_ports_id_fk" FOREIGN KEY ("port_id") REFERENCES "public"."ports"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vessel_certificates" ADD CONSTRAINT "vessel_certificates_vessel_id_vessels_id_fk" FOREIGN KEY ("vessel_id") REFERENCES "public"."vessels"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vessels" ADD CONSTRAINT "vessels_home_port_id_ports_id_fk" FOREIGN KEY ("home_port_id") REFERENCES "public"."ports"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "voyages" ADD CONSTRAINT "voyages_vessel_id_vessels_id_fk" FOREIGN KEY ("vessel_id") REFERENCES "public"."vessels"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "activity_created_idx" ON "activity_log" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "orders_status_idx" ON "cargo_orders" USING btree ("status");--> statement-breakpoint
CREATE INDEX "orders_customer_idx" ON "cargo_orders" USING btree ("customer_id");--> statement-breakpoint
CREATE INDEX "orders_voyage_idx" ON "cargo_orders" USING btree ("voyage_id");--> statement-breakpoint
CREATE INDEX "orders_laycan_idx" ON "cargo_orders" USING btree ("laycan_start");--> statement-breakpoint
CREATE INDEX "inspections_vessel_idx" ON "inspections" USING btree ("vessel_id");--> statement-breakpoint
CREATE INDEX "manifest_lines_manifest_idx" ON "manifest_lines" USING btree ("manifest_id");--> statement-breakpoint
CREATE INDEX "manifests_voyage_idx" ON "manifests" USING btree ("voyage_id");--> statement-breakpoint
CREATE INDEX "port_calls_voyage_idx" ON "port_calls" USING btree ("voyage_id");--> statement-breakpoint
CREATE INDEX "port_calls_port_idx" ON "port_calls" USING btree ("port_id");--> statement-breakpoint
CREATE INDEX "tank_history_tank_idx" ON "tank_cargo_history" USING btree ("tank_id","loaded_at");--> statement-breakpoint
CREATE INDEX "cleanings_tank_idx" ON "tank_cleanings" USING btree ("tank_id");--> statement-breakpoint
CREATE INDEX "cleanings_performed_idx" ON "tank_cleanings" USING btree ("performed_at");--> statement-breakpoint
CREATE UNIQUE INDEX "tanks_vessel_code_idx" ON "tanks" USING btree ("vessel_id","code");--> statement-breakpoint
CREATE INDEX "tanks_vessel_idx" ON "tanks" USING btree ("vessel_id");--> statement-breakpoint
CREATE INDEX "terminals_port_idx" ON "terminals" USING btree ("port_id");--> statement-breakpoint
CREATE INDEX "certs_vessel_idx" ON "vessel_certificates" USING btree ("vessel_id");--> statement-breakpoint
CREATE INDEX "voyages_vessel_idx" ON "voyages" USING btree ("vessel_id");--> statement-breakpoint
CREATE INDEX "voyages_status_idx" ON "voyages" USING btree ("status");