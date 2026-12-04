CREATE TABLE "doc_database_view" (
	"id" serial PRIMARY KEY NOT NULL,
	"database_id" integer NOT NULL,
	"name" text NOT NULL,
	"type" text NOT NULL,
	"config" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"position" integer NOT NULL,
	CONSTRAINT "doc_database_view_type_check" CHECK ("doc_database_view"."type" IN ('table', 'list', 'cards', 'kanban', 'calendar', 'chart'))
);
--> statement-breakpoint
ALTER TABLE "doc_database_view" ADD CONSTRAINT "doc_database_view_database_id_doc_database_id_fk" FOREIGN KEY ("database_id") REFERENCES "public"."doc_database"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "doc_database_view_database_idx" ON "doc_database_view" USING btree ("database_id");