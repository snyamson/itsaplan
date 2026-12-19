CREATE TABLE "claude_code_login" (
	"id" integer PRIMARY KEY DEFAULT 1 NOT NULL,
	"files" text NOT NULL,
	"email" text,
	"expires_at" timestamp with time zone,
	"connected_by_user_id" text,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "claude_code_login" ADD CONSTRAINT "claude_code_login_connected_by_user_id_user_id_fk" FOREIGN KEY ("connected_by_user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;