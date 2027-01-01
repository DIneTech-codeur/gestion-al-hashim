-- AL-HASHIM MANAGEMENT | PostgreSQL : structure initiale sur une BASE VIDE uniquement.
-- Généré par drizzle-kit export à partir de src/db/schema.ts ; aucune donnée du centre.
BEGIN;
CREATE TABLE "administrative_documents" (
	"id" serial PRIMARY KEY NOT NULL,
	"document_number" text NOT NULL,
	"document_type" text NOT NULL,
	"learner_id" integer,
	"title" text NOT NULL,
	"issue_date" text NOT NULL,
	"mention" text,
	"notes" text,
	"is_archived" boolean DEFAULT false NOT NULL,
	"issued_by" text NOT NULL,
	"is_demo" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "administrative_documents_document_number_unique" UNIQUE("document_number")
);

CREATE TABLE "announcements" (
	"id" serial PRIMARY KEY NOT NULL,
	"title" text NOT NULL,
	"content" text NOT NULL,
	"category" text DEFAULT 'ANNONCE_INTERNE' NOT NULL,
	"target_audience" text DEFAULT 'TOUS' NOT NULL,
	"formation_id" integer,
	"is_pinned" boolean DEFAULT false NOT NULL,
	"published_by" text NOT NULL,
	"is_demo" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE "audit_logs" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer,
	"user_name" text NOT NULL,
	"user_role" text NOT NULL,
	"action" text NOT NULL,
	"module" text NOT NULL,
	"entity_id" text,
	"details" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE "boarding_issues" (
	"id" serial PRIMARY KEY NOT NULL,
	"room_id" integer,
	"title" text NOT NULL,
	"description" text NOT NULL,
	"priority" text DEFAULT 'MOYENNE' NOT NULL,
	"status" text DEFAULT 'OUVERT' NOT NULL,
	"reported_by" text NOT NULL,
	"resolved_at" text,
	"resolution_notes" text,
	"is_demo" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE "boarding_movements" (
	"id" serial PRIMARY KEY NOT NULL,
	"learner_id" integer NOT NULL,
	"movement_type" text NOT NULL,
	"movement_date" text NOT NULL,
	"movement_time" text NOT NULL,
	"destination_or_origin" text NOT NULL,
	"reason" text NOT NULL,
	"authorized_by" text NOT NULL,
	"returned_at" text,
	"is_demo" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE "center_settings" (
	"id" serial PRIMARY KEY NOT NULL,
	"center_name" text DEFAULT 'Atelier d''Apprentissage du Quran et des Métiers AL-HASHIM' NOT NULL,
	"short_name" text DEFAULT 'AL-HASHIM' NOT NULL,
	"city" text DEFAULT 'Djougou' NOT NULL,
	"country" text DEFAULT 'Bénin' NOT NULL,
	"address" text DEFAULT 'Djougou, Bénin' NOT NULL,
	"phone" text DEFAULT '' NOT NULL,
	"email" text DEFAULT '' NOT NULL,
	"academic_year" text DEFAULT '2025-2026' NOT NULL,
	"director_name" text DEFAULT '' NOT NULL,
	"currency" text DEFAULT 'FCFA' NOT NULL,
	"registration_fee" integer DEFAULT 5000 NOT NULL,
	"annual_tuition_fee" integer DEFAULT 350000 NOT NULL,
	"tranche1_amount" integer DEFAULT 120000 NOT NULL,
	"tranche2_amount" integer DEFAULT 120000 NOT NULL,
	"tranche3_amount" integer DEFAULT 110000 NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE "class_groups" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"formation_id" integer NOT NULL,
	"teacher_id" integer,
	"quran_teacher_id" integer,
	"room" text NOT NULL,
	"schedule" text NOT NULL,
	"academic_year" text DEFAULT '2025-2026' NOT NULL,
	"max_students" integer DEFAULT 25 NOT NULL,
	"progress_note" text,
	"progress_percent" integer DEFAULT 0 NOT NULL,
	"is_demo" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE "dorm_rooms" (
	"id" serial PRIMARY KEY NOT NULL,
	"room_number" text NOT NULL,
	"building" text NOT NULL,
	"gender" text DEFAULT 'M' NOT NULL,
	"capacity" integer DEFAULT 6 NOT NULL,
	"status" text DEFAULT 'DISPONIBLE' NOT NULL,
	"equipment_notes" text,
	"is_demo" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "dorm_rooms_room_number_unique" UNIQUE("room_number")
);

CREATE TABLE "equipment_incidents" (
	"id" serial PRIMARY KEY NOT NULL,
	"equipment_id" integer NOT NULL,
	"incident_date" text NOT NULL,
	"incident_type" text NOT NULL,
	"quantity_affected" integer DEFAULT 1 NOT NULL,
	"description" text NOT NULL,
	"repair_cost" integer DEFAULT 0 NOT NULL,
	"status" text DEFAULT 'SIGNALE' NOT NULL,
	"reported_by" text NOT NULL,
	"resolved_date" text,
	"is_demo" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE "equipments" (
	"id" serial PRIMARY KEY NOT NULL,
	"inventory_code" text NOT NULL,
	"name" text NOT NULL,
	"category" text NOT NULL,
	"formation_id" integer,
	"total_quantity" integer DEFAULT 1 NOT NULL,
	"available_quantity" integer DEFAULT 1 NOT NULL,
	"damaged_quantity" integer DEFAULT 0 NOT NULL,
	"condition" text DEFAULT 'BON_ETAT' NOT NULL,
	"location" text NOT NULL,
	"acquisition_date" text,
	"unit_value" integer DEFAULT 0 NOT NULL,
	"notes" text,
	"is_demo" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "equipments_inventory_code_unique" UNIQUE("inventory_code")
);

CREATE TABLE "evaluations" (
	"id" serial PRIMARY KEY NOT NULL,
	"learner_id" integer NOT NULL,
	"formation_id" integer NOT NULL,
	"class_group_id" integer,
	"title" text NOT NULL,
	"category" text DEFAULT 'METIER' NOT NULL,
	"score" double precision NOT NULL,
	"max_score" integer DEFAULT 20 NOT NULL,
	"appreciation" text,
	"evaluation_date" text NOT NULL,
	"recorded_by" text NOT NULL,
	"is_demo" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE "financial_transactions" (
	"id" serial PRIMARY KEY NOT NULL,
	"reference" text NOT NULL,
	"type" text NOT NULL,
	"category" text NOT NULL,
	"label" text NOT NULL,
	"amount" integer NOT NULL,
	"transaction_date" text NOT NULL,
	"payment_method" text DEFAULT 'ESPECES' NOT NULL,
	"beneficiary_or_payer" text,
	"notes" text,
	"recorded_by" text NOT NULL,
	"is_demo" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "financial_transactions_reference_unique" UNIQUE("reference")
);

CREATE TABLE "formations" (
	"id" serial PRIMARY KEY NOT NULL,
	"code" text NOT NULL,
	"name" text NOT NULL,
	"description" text NOT NULL,
	"quran_program" text DEFAULT 'Lecture coranique, Tajwid pratique et mémorisation (Hifz)' NOT NULL,
	"duration_months" integer DEFAULT 12 NOT NULL,
	"annual_fee" integer DEFAULT 350000 NOT NULL,
	"lead_teacher_id" integer,
	"capacity" integer DEFAULT 30 NOT NULL,
	"syllabus" text NOT NULL,
	"progress_percent" integer DEFAULT 0 NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"is_demo" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "formations_code_unique" UNIQUE("code")
);

CREATE TABLE "learner_attendance" (
	"id" serial PRIMARY KEY NOT NULL,
	"learner_id" integer NOT NULL,
	"formation_id" integer NOT NULL,
	"class_group_id" integer,
	"date" text NOT NULL,
	"status" text DEFAULT 'PRESENT' NOT NULL,
	"minutes_late" integer DEFAULT 0 NOT NULL,
	"is_justified" boolean DEFAULT false NOT NULL,
	"justification" text,
	"recorded_by" text NOT NULL,
	"is_demo" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE "learners" (
	"id" serial PRIMARY KEY NOT NULL,
	"matricule" text NOT NULL,
	"first_name" text NOT NULL,
	"last_name" text NOT NULL,
	"gender" text DEFAULT 'M' NOT NULL,
	"birth_date" text NOT NULL,
	"birth_place" text NOT NULL,
	"nationality" text DEFAULT 'Béninoise' NOT NULL,
	"photo_data_url" text,
	"address" text NOT NULL,
	"phone" text,
	"guardian_name" text NOT NULL,
	"guardian_relation" text DEFAULT 'Père' NOT NULL,
	"guardian_phone" text NOT NULL,
	"guardian_profession" text,
	"guardian_address" text,
	"emergency_contact_name" text NOT NULL,
	"emergency_contact_phone" text NOT NULL,
	"formation_id" integer NOT NULL,
	"class_group_id" integer,
	"enrollment_date" text NOT NULL,
	"academic_year" text DEFAULT '2025-2026' NOT NULL,
	"is_reinscription" boolean DEFAULT false NOT NULL,
	"status" text DEFAULT 'ACTIF' NOT NULL,
	"previous_schooling" text,
	"quran_level" text DEFAULT 'Juz Amma - Initiation Tajwid' NOT NULL,
	"administrative_notes" text,
	"discount_amount" integer DEFAULT 0 NOT NULL,
	"discount_reason" text,
	"discount_approved_by" text,
	"needs_boarding" boolean DEFAULT false NOT NULL,
	"is_archived" boolean DEFAULT false NOT NULL,
	"is_demo" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "learners_matricule_unique" UNIQUE("matricule")
);

CREATE TABLE "login_logs" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer,
	"username_attempt" text NOT NULL,
	"role" text,
	"success" boolean NOT NULL,
	"reason" text,
	"ip_address" text,
	"user_agent" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE "meal_logs" (
	"id" serial PRIMARY KEY NOT NULL,
	"meal_date" text NOT NULL,
	"meal_type" text NOT NULL,
	"menu" text NOT NULL,
	"servings_count" integer NOT NULL,
	"cost_estimate" integer DEFAULT 0 NOT NULL,
	"observations" text,
	"recorded_by" text NOT NULL,
	"is_demo" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE "payments" (
	"id" serial PRIMARY KEY NOT NULL,
	"receipt_number" text NOT NULL,
	"learner_id" integer NOT NULL,
	"payment_type" text NOT NULL,
	"amount" integer NOT NULL,
	"payment_method" text DEFAULT 'ESPECES' NOT NULL,
	"payment_date" text NOT NULL,
	"reference" text,
	"notes" text,
	"recorded_by" text NOT NULL,
	"is_demo" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "payments_receipt_number_unique" UNIQUE("receipt_number")
);

CREATE TABLE "room_assignments" (
	"id" serial PRIMARY KEY NOT NULL,
	"room_id" integer NOT NULL,
	"learner_id" integer NOT NULL,
	"bed_number" text NOT NULL,
	"start_date" text NOT NULL,
	"end_date" text,
	"is_active" boolean DEFAULT true NOT NULL,
	"notes" text,
	"assigned_by" text NOT NULL,
	"is_demo" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE "sessions" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"expires_at" timestamp NOT NULL,
	"ip_address" text,
	"user_agent" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE "staff" (
	"id" serial PRIMARY KEY NOT NULL,
	"staff_code" text NOT NULL,
	"first_name" text NOT NULL,
	"last_name" text NOT NULL,
	"gender" text DEFAULT 'M' NOT NULL,
	"staff_type" text DEFAULT 'ENSEIGNANT' NOT NULL,
	"phone" text NOT NULL,
	"email" text,
	"address" text NOT NULL,
	"specialty" text NOT NULL,
	"qualifications" text,
	"hire_date" text NOT NULL,
	"salary" integer DEFAULT 0 NOT NULL,
	"status" text DEFAULT 'ACTIF' NOT NULL,
	"notes" text,
	"is_demo" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "staff_staff_code_unique" UNIQUE("staff_code")
);

CREATE TABLE "staff_attendance" (
	"id" serial PRIMARY KEY NOT NULL,
	"staff_id" integer NOT NULL,
	"date" text NOT NULL,
	"status" text DEFAULT 'PRESENT' NOT NULL,
	"arrival_time" text,
	"activity_summary" text,
	"recorded_by" text,
	"is_demo" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE "users" (
	"id" serial PRIMARY KEY NOT NULL,
	"username" text NOT NULL,
	"email" text NOT NULL,
	"password_hash" text NOT NULL,
	"full_name" text NOT NULL,
	"phone" text,
	"role" text DEFAULT 'SECRETARIAT' NOT NULL,
	"staff_id" integer,
	"is_active" boolean DEFAULT true NOT NULL,
	"is_demo" boolean DEFAULT false NOT NULL,
	"last_login_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "users_username_unique" UNIQUE("username"),
	CONSTRAINT "users_email_unique" UNIQUE("email")
);

ALTER TABLE "administrative_documents" ADD CONSTRAINT "administrative_documents_learner_id_learners_id_fk" FOREIGN KEY ("learner_id") REFERENCES "public"."learners"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "announcements" ADD CONSTRAINT "announcements_formation_id_formations_id_fk" FOREIGN KEY ("formation_id") REFERENCES "public"."formations"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "boarding_issues" ADD CONSTRAINT "boarding_issues_room_id_dorm_rooms_id_fk" FOREIGN KEY ("room_id") REFERENCES "public"."dorm_rooms"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "boarding_movements" ADD CONSTRAINT "boarding_movements_learner_id_learners_id_fk" FOREIGN KEY ("learner_id") REFERENCES "public"."learners"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "class_groups" ADD CONSTRAINT "class_groups_formation_id_formations_id_fk" FOREIGN KEY ("formation_id") REFERENCES "public"."formations"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "class_groups" ADD CONSTRAINT "class_groups_teacher_id_staff_id_fk" FOREIGN KEY ("teacher_id") REFERENCES "public"."staff"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "class_groups" ADD CONSTRAINT "class_groups_quran_teacher_id_staff_id_fk" FOREIGN KEY ("quran_teacher_id") REFERENCES "public"."staff"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "equipment_incidents" ADD CONSTRAINT "equipment_incidents_equipment_id_equipments_id_fk" FOREIGN KEY ("equipment_id") REFERENCES "public"."equipments"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "equipments" ADD CONSTRAINT "equipments_formation_id_formations_id_fk" FOREIGN KEY ("formation_id") REFERENCES "public"."formations"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "evaluations" ADD CONSTRAINT "evaluations_learner_id_learners_id_fk" FOREIGN KEY ("learner_id") REFERENCES "public"."learners"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "evaluations" ADD CONSTRAINT "evaluations_formation_id_formations_id_fk" FOREIGN KEY ("formation_id") REFERENCES "public"."formations"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "evaluations" ADD CONSTRAINT "evaluations_class_group_id_class_groups_id_fk" FOREIGN KEY ("class_group_id") REFERENCES "public"."class_groups"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "formations" ADD CONSTRAINT "formations_lead_teacher_id_staff_id_fk" FOREIGN KEY ("lead_teacher_id") REFERENCES "public"."staff"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "learner_attendance" ADD CONSTRAINT "learner_attendance_learner_id_learners_id_fk" FOREIGN KEY ("learner_id") REFERENCES "public"."learners"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "learner_attendance" ADD CONSTRAINT "learner_attendance_formation_id_formations_id_fk" FOREIGN KEY ("formation_id") REFERENCES "public"."formations"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "learner_attendance" ADD CONSTRAINT "learner_attendance_class_group_id_class_groups_id_fk" FOREIGN KEY ("class_group_id") REFERENCES "public"."class_groups"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "learners" ADD CONSTRAINT "learners_formation_id_formations_id_fk" FOREIGN KEY ("formation_id") REFERENCES "public"."formations"("id") ON DELETE restrict ON UPDATE no action;
ALTER TABLE "learners" ADD CONSTRAINT "learners_class_group_id_class_groups_id_fk" FOREIGN KEY ("class_group_id") REFERENCES "public"."class_groups"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "login_logs" ADD CONSTRAINT "login_logs_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "payments" ADD CONSTRAINT "payments_learner_id_learners_id_fk" FOREIGN KEY ("learner_id") REFERENCES "public"."learners"("id") ON DELETE restrict ON UPDATE no action;
ALTER TABLE "room_assignments" ADD CONSTRAINT "room_assignments_room_id_dorm_rooms_id_fk" FOREIGN KEY ("room_id") REFERENCES "public"."dorm_rooms"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "room_assignments" ADD CONSTRAINT "room_assignments_learner_id_learners_id_fk" FOREIGN KEY ("learner_id") REFERENCES "public"."learners"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "staff_attendance" ADD CONSTRAINT "staff_attendance_staff_id_staff_id_fk" FOREIGN KEY ("staff_id") REFERENCES "public"."staff"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "users" ADD CONSTRAINT "users_staff_id_staff_id_fk" FOREIGN KEY ("staff_id") REFERENCES "public"."staff"("id") ON DELETE set null ON UPDATE no action;
CREATE TABLE IF NOT EXISTS "cancelled_receipts" (
  "id" serial PRIMARY KEY NOT NULL,
  "receipt_number" text NOT NULL UNIQUE,
  "learner_id" integer NOT NULL,
  "amount" integer NOT NULL,
  "reason" text NOT NULL,
  "cancelled_by" text NOT NULL,
  "cancelled_at" timestamp DEFAULT now() NOT NULL
);
ALTER TABLE "staff" ADD COLUMN IF NOT EXISTS "photo_data_url" text;
CREATE TABLE IF NOT EXISTS "quran_progress" (
  "id" serial PRIMARY KEY NOT NULL,
  "learner_id" integer NOT NULL REFERENCES "learners"("id") ON DELETE CASCADE,
  "date" text NOT NULL,
  "type" text NOT NULL,
  "surah" text NOT NULL,
  "verses" text NOT NULL DEFAULT '',
  "hizb" integer,
  "mention" text NOT NULL,
  "recorded_by" text NOT NULL
);
CREATE TABLE IF NOT EXISTS "learner_notes" (
  "id" serial PRIMARY KEY NOT NULL,
  "learner_id" integer NOT NULL REFERENCES "learners"("id") ON DELETE CASCADE,
  "date" text NOT NULL,
  "category" text NOT NULL,
  "content" text NOT NULL,
  "visible_to_parent" boolean NOT NULL DEFAULT false,
  "recorded_by" text NOT NULL
);
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "pin_hash" text;
CREATE UNIQUE INDEX IF NOT EXISTS "users_pin_hash_unique" ON "users" ("pin_hash");
CREATE TABLE IF NOT EXISTS "parent_accounts" (
  "id" serial PRIMARY KEY NOT NULL,
  "phone" text NOT NULL UNIQUE,
  "pin_hash" text NOT NULL
);
ALTER TABLE "center_settings" ADD COLUMN IF NOT EXISTS "reinscription_fee" integer NOT NULL DEFAULT 5000;
CREATE TABLE IF NOT EXISTS "bulletin_marks" (
  "id" serial PRIMARY KEY NOT NULL,
  "learner_id" integer NOT NULL REFERENCES "learners"("id") ON DELETE CASCADE,
  "year" text NOT NULL,
  "period" integer NOT NULL,
  "subject" text NOT NULL,
  "mark" real NOT NULL,
  UNIQUE ("learner_id", "year", "period", "subject")
);
CREATE TABLE IF NOT EXISTS "bulletin_info" (
  "id" serial PRIMARY KEY NOT NULL,
  "learner_id" integer NOT NULL REFERENCES "learners"("id") ON DELETE CASCADE,
  "year" text NOT NULL,
  "period" integer NOT NULL,
  "arabic_name" text NOT NULL DEFAULT '',
  "memorisation" text NOT NULL DEFAULT '',
  UNIQUE ("learner_id", "year", "period")
);
CREATE TABLE IF NOT EXISTS "seals" (
  "key" text PRIMARY KEY NOT NULL,
  "data" text NOT NULL
);
COMMIT;

CREATE TABLE IF NOT EXISTS "bulletin_notes" (
  "id" serial PRIMARY KEY NOT NULL,
  "learner_id" integer NOT NULL REFERENCES "learners"("id") ON DELETE CASCADE,
  "year" text NOT NULL,
  "period" integer NOT NULL,
  "kind" text NOT NULL,
  "subject" text NOT NULL,
  "mark" real NOT NULL,
  UNIQUE ("learner_id", "year", "period", "kind", "subject")
);

ALTER TABLE "formations" ADD COLUMN IF NOT EXISTS "subjects" text NOT NULL DEFAULT '';
ALTER TABLE "learners" ADD COLUMN IF NOT EXISTS "subjects" text NOT NULL DEFAULT '';
