CREATE TABLE "mail_link" (
	"user_id" text PRIMARY KEY NOT NULL,
	"engine_user_id" text NOT NULL,
	"engine_email" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "mail_link_engine_user_id_unique" UNIQUE("engine_user_id")
);
--> statement-breakpoint
ALTER TABLE "mail_link" ADD CONSTRAINT "mail_link_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;