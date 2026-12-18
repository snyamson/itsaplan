CREATE TABLE IF NOT EXISTS "document_comment_guest" (
	"comment_id" uuid PRIMARY KEY NOT NULL,
	"key_hash" text NOT NULL,
	"name" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "document_link_access" (
	"document_id" integer PRIMARY KEY NOT NULL,
	"token" text NOT NULL,
	"access" text NOT NULL
);
--> statement-breakpoint
ALTER TABLE "document_comment_guest" DROP CONSTRAINT IF EXISTS "document_comment_guest_comment_id_document_comment_id_fk";--> statement-breakpoint
ALTER TABLE "document_comment_guest" ADD CONSTRAINT "document_comment_guest_comment_id_document_comment_id_fk" FOREIGN KEY ("comment_id") REFERENCES "public"."document_comment"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "document_link_access" DROP CONSTRAINT IF EXISTS "document_link_access_document_id_project_document_id_fk";--> statement-breakpoint
ALTER TABLE "document_link_access" ADD CONSTRAINT "document_link_access_document_id_project_document_id_fk" FOREIGN KEY ("document_id") REFERENCES "public"."project_document"("id") ON DELETE cascade ON UPDATE no action;