CREATE TABLE "agent_budget" (
	"id" serial PRIMARY KEY NOT NULL,
	"workspace_id" integer NOT NULL,
	"scope" text NOT NULL,
	"team_id" integer,
	"project_id" integer,
	"period" text NOT NULL,
	"limit_usd" double precision NOT NULL,
	"warned_period" date,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "agent_budget_unique" UNIQUE NULLS NOT DISTINCT("workspace_id","scope","team_id","project_id","period")
);
--> statement-breakpoint
CREATE TABLE "agent_spend_run" (
	"trace_id" text PRIMARY KEY NOT NULL,
	"workspace_id" integer NOT NULL,
	"day" date NOT NULL,
	"team_id" integer NOT NULL,
	"project_id" integer NOT NULL,
	"user_id" text NOT NULL,
	"cost_usd" double precision NOT NULL,
	"unpriced_calls" integer NOT NULL
);
--> statement-breakpoint
ALTER TABLE "agent_budget" ADD CONSTRAINT "agent_budget_workspace_id_workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspace"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agent_budget" ADD CONSTRAINT "agent_budget_team_id_team_id_fk" FOREIGN KEY ("team_id") REFERENCES "public"."team"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agent_budget" ADD CONSTRAINT "agent_budget_project_id_project_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."project"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agent_spend_run" ADD CONSTRAINT "agent_spend_run_workspace_id_workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspace"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "agent_spend_run_workspace_day_idx" ON "agent_spend_run" USING btree ("workspace_id","day");