CREATE TABLE "form" (
	"id" serial PRIMARY KEY NOT NULL,
	"project_id" integer NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"intro" text DEFAULT '' NOT NULL,
	"fields" jsonb NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "form_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "form_request" (
	"id" serial PRIMARY KEY NOT NULL,
	"project_id" integer NOT NULL,
	"form_id" integer,
	"status" text DEFAULT 'waiting' NOT NULL,
	"snoozed_until" timestamp with time zone,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"subject" text NOT NULL,
	"message" text NOT NULL,
	"answers" jsonb NOT NULL,
	"locale" text NOT NULL,
	"token_hash" text NOT NULL,
	"token" jsonb NOT NULL,
	"issue_id" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"decided_at" timestamp with time zone,
	CONSTRAINT "form_request_token_hash_unique" UNIQUE("token_hash")
);
--> statement-breakpoint
CREATE TABLE "form_request_file" (
	"id" serial PRIMARY KEY NOT NULL,
	"request_id" integer,
	"s3_key" text NOT NULL,
	"filename" text NOT NULL,
	"content_type" text NOT NULL,
	"size_bytes" integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE "form_request_message" (
	"id" serial PRIMARY KEY NOT NULL,
	"request_id" integer NOT NULL,
	"from_sender" boolean NOT NULL,
	"author_name" text NOT NULL,
	"body" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "workspace_portal" (
	"workspace_id" integer PRIMARY KEY NOT NULL,
	"enabled" boolean DEFAULT false NOT NULL,
	"name" text DEFAULT '' NOT NULL,
	"address" text,
	"logo_light" jsonb,
	"logo_dark" jsonb,
	CONSTRAINT "workspace_portal_address_unique" UNIQUE("address")
);
--> statement-breakpoint
ALTER TABLE "form" ADD CONSTRAINT "form_project_id_project_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."project"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "form_request" ADD CONSTRAINT "form_request_project_id_project_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."project"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "form_request" ADD CONSTRAINT "form_request_form_id_form_id_fk" FOREIGN KEY ("form_id") REFERENCES "public"."form"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "form_request" ADD CONSTRAINT "form_request_issue_id_issue_id_fk" FOREIGN KEY ("issue_id") REFERENCES "public"."issue"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "form_request_file" ADD CONSTRAINT "form_request_file_request_id_form_request_id_fk" FOREIGN KEY ("request_id") REFERENCES "public"."form_request"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "form_request_message" ADD CONSTRAINT "form_request_message_request_id_form_request_id_fk" FOREIGN KEY ("request_id") REFERENCES "public"."form_request"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "workspace_portal" ADD CONSTRAINT "workspace_portal_workspace_id_workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspace"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "form_project_idx" ON "form" USING btree ("project_id");--> statement-breakpoint
CREATE INDEX "form_request_project_idx" ON "form_request" USING btree ("project_id","status","created_at");--> statement-breakpoint
CREATE INDEX "form_request_issue_idx" ON "form_request" USING btree ("issue_id");--> statement-breakpoint
CREATE INDEX "form_request_file_request_idx" ON "form_request_file" USING btree ("request_id");--> statement-breakpoint
CREATE INDEX "form_request_message_request_idx" ON "form_request_message" USING btree ("request_id");