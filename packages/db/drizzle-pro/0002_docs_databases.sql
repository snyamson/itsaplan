CREATE TABLE "doc_database" (
	"id" serial PRIMARY KEY NOT NULL,
	"project_id" integer NOT NULL,
	"name" text NOT NULL,
	"home_document_id" integer,
	"owner_user_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "doc_database_field" (
	"id" serial PRIMARY KEY NOT NULL,
	"database_id" integer NOT NULL,
	"name" text NOT NULL,
	"type" text NOT NULL,
	"options" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"position" integer NOT NULL,
	CONSTRAINT "doc_database_field_type_check" CHECK ("doc_database_field"."type" IN ('text', 'number', 'select', 'multi_select', 'date', 'checkbox', 'url', 'member'))
);
--> statement-breakpoint
CREATE TABLE "doc_database_row" (
	"id" serial PRIMARY KEY NOT NULL,
	"database_id" integer NOT NULL,
	"values" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"position" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "doc_database_share" (
	"document_id" integer NOT NULL,
	"database_id" integer NOT NULL,
	"token" text NOT NULL,
	"created_by_user_id" text,
	CONSTRAINT "doc_database_share_document_id_database_id_pk" PRIMARY KEY("document_id","database_id")
);
--> statement-breakpoint
ALTER TABLE "doc_database" ADD CONSTRAINT "doc_database_project_id_project_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."project"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "doc_database" ADD CONSTRAINT "doc_database_home_document_id_project_document_id_fk" FOREIGN KEY ("home_document_id") REFERENCES "public"."project_document"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "doc_database" ADD CONSTRAINT "doc_database_owner_user_id_user_id_fk" FOREIGN KEY ("owner_user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "doc_database_field" ADD CONSTRAINT "doc_database_field_database_id_doc_database_id_fk" FOREIGN KEY ("database_id") REFERENCES "public"."doc_database"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "doc_database_row" ADD CONSTRAINT "doc_database_row_database_id_doc_database_id_fk" FOREIGN KEY ("database_id") REFERENCES "public"."doc_database"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "doc_database_share" ADD CONSTRAINT "doc_database_share_document_id_project_document_id_fk" FOREIGN KEY ("document_id") REFERENCES "public"."project_document"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "doc_database_share" ADD CONSTRAINT "doc_database_share_database_id_doc_database_id_fk" FOREIGN KEY ("database_id") REFERENCES "public"."doc_database"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "doc_database_share" ADD CONSTRAINT "doc_database_share_created_by_user_id_user_id_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "doc_database_project_idx" ON "doc_database" USING btree ("project_id");--> statement-breakpoint
CREATE INDEX "doc_database_field_database_idx" ON "doc_database_field" USING btree ("database_id");--> statement-breakpoint
CREATE INDEX "doc_database_row_database_idx" ON "doc_database_row" USING btree ("database_id","position");