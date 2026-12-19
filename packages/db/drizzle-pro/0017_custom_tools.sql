CREATE TABLE "custom_tool_grant" (
	"package_id" integer NOT NULL,
	"team_id" integer NOT NULL,
	CONSTRAINT "custom_tool_grant_package_id_team_id_pk" PRIMARY KEY("package_id","team_id")
);
--> statement-breakpoint
CREATE TABLE "custom_tool_package" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"source" text NOT NULL,
	"tools" jsonb NOT NULL,
	"uploaded_by_user_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "custom_tool_package_name_unique" UNIQUE("name")
);
--> statement-breakpoint
ALTER TABLE "custom_tool_grant" ADD CONSTRAINT "custom_tool_grant_package_id_custom_tool_package_id_fk" FOREIGN KEY ("package_id") REFERENCES "public"."custom_tool_package"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "custom_tool_grant" ADD CONSTRAINT "custom_tool_grant_team_id_team_id_fk" FOREIGN KEY ("team_id") REFERENCES "public"."team"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "custom_tool_package" ADD CONSTRAINT "custom_tool_package_uploaded_by_user_id_user_id_fk" FOREIGN KEY ("uploaded_by_user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;