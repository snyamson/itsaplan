CREATE TABLE "mail_signature" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"name" text NOT NULL,
	"html" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "mail_link" ADD COLUMN "new_signature_id" text;--> statement-breakpoint
ALTER TABLE "mail_link" ADD COLUMN "reply_signature_id" text;--> statement-breakpoint
ALTER TABLE "mail_signature" ADD CONSTRAINT "mail_signature_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "mail_signature_user_idx" ON "mail_signature" USING btree ("user_id");--> statement-breakpoint
ALTER TABLE "mail_link" ADD CONSTRAINT "mail_link_new_signature_id_mail_signature_id_fk" FOREIGN KEY ("new_signature_id") REFERENCES "public"."mail_signature"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mail_link" ADD CONSTRAINT "mail_link_reply_signature_id_mail_signature_id_fk" FOREIGN KEY ("reply_signature_id") REFERENCES "public"."mail_signature"("id") ON DELETE set null ON UPDATE no action;