// Tables of the Pro features. They are kept out of ./index.ts and migrated from
// ../../drizzle-pro (drizzle.pro.config.ts), which the migrate step applies after the
// core's as the build's own migrations, so the core's migration history stays upstream's.
import {
  bigserial,
  check,
  date,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  serial,
  text,
  timestamp,
  unique,
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import { agentTool, project, projectDocument, team, workspace } from './app';
import { user } from './auth';

// One write somebody made through the api, or one sign-in. The workspace is the one the
// request acted in, null for the instance's own settings, for a sign-in, and once the
// workspace is deleted, when its events stay in the instance's log. Who and where are
// copied in, so an event still reads after the account, team or project is deleted.
export const auditEvent = pgTable(
  'audit_event',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    workspaceId: integer('workspace_id').references(() => workspace.id, { onDelete: 'set null' }),
    actorId: text('actor_id').references(() => user.id, { onDelete: 'set null' }),
    actorName: text('actor_name').notNull(),
    actorEmail: text('actor_email').notNull(),
    // 'sign_in', or the request: its method and its route as declared, `/issues/:issueId`.
    action: text('action').notNull(),
    method: text('method'),
    route: text('route'),
    // The project, team or workspace the request acted in, as it was named then.
    target: text('target'),
    // How the request arrived: 'web', 'api_key' or 'mcp'.
    via: text('via').notNull(),
    ip: text('ip'),
  },
  (t) => [
    index('audit_event_workspace_created_idx').on(t.workspaceId, t.createdAt),
    index('audit_event_created_idx').on(t.createdAt),
    index('audit_event_actor_idx').on(t.actorId),
  ],
);

// The email domains a workspace admits. With any listed, an address at none of them is
// not invited into its teams nor provisioned by its SCIM, and one it invited may sign up
// at them; with none, the instance's rules apply.
export const workspaceEmailDomain = pgTable(
  'workspace_email_domain',
  {
    workspaceId: integer('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    domain: text('domain').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.workspaceId, t.domain] }),
    index('workspace_email_domain_domain_idx').on(t.domain),
  ],
);

// A database a Docs page shows. It belongs to a project; who may open it follows its home
// page, and with no home page its owner.
export const docDatabase = pgTable(
  'doc_database',
  {
    id: serial('id').primaryKey(),
    projectId: integer('project_id')
      .notNull()
      .references(() => project.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    homeDocumentId: integer('home_document_id').references(() => projectDocument.id, {
      onDelete: 'set null',
    }),
    ownerUserId: text('owner_user_id').references(() => user.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('doc_database_project_idx').on(t.projectId)],
);

export const docDatabaseField = pgTable(
  'doc_database_field',
  {
    id: serial('id').primaryKey(),
    databaseId: integer('database_id')
      .notNull()
      .references(() => docDatabase.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    type: text('type').notNull(),
    options: jsonb('options').$type<{ id: string; name: string }[]>().notNull().default([]),
    position: integer('position').notNull(),
  },
  (t) => [
    index('doc_database_field_database_idx').on(t.databaseId),
    check(
      'doc_database_field_type_check',
      sql`${t.type} IN ('text', 'number', 'select', 'multi_select', 'date', 'checkbox', 'url', 'member')`,
    ),
  ],
);

// A row's cells, keyed by field id. A missing key is an empty cell.
export const docDatabaseRow = pgTable(
  'doc_database_row',
  {
    id: serial('id').primaryKey(),
    databaseId: integer('database_id')
      .notNull()
      .references(() => docDatabase.id, { onDelete: 'cascade' }),
    values: jsonb('values').$type<Record<string, unknown>>().notNull().default({}),
    position: integer('position').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('doc_database_row_database_idx').on(t.databaseId, t.position)],
);

// A database whose rows a page's public link shows. It holds the link it was switched on
// for, so a new link starts with it off.
export const docDatabaseShare = pgTable(
  'doc_database_share',
  {
    documentId: integer('document_id')
      .notNull()
      .references(() => projectDocument.id, { onDelete: 'cascade' }),
    databaseId: integer('database_id')
      .notNull()
      .references(() => docDatabase.id, { onDelete: 'cascade' }),
    token: text('token').notNull(),
    createdByUserId: text('created_by_user_id').references(() => user.id, { onDelete: 'set null' }),
  },
  (t) => [primaryKey({ columns: [t.documentId, t.databaseId] })],
);

// One way of showing a database: a table, list, cards, Kanban, calendar or chart, with its own
// filters and sorting.
export const docDatabaseView = pgTable(
  'doc_database_view',
  {
    id: serial('id').primaryKey(),
    databaseId: integer('database_id')
      .notNull()
      .references(() => docDatabase.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    type: text('type').notNull(),
    config: jsonb('config').$type<Record<string, unknown>>().notNull().default({}),
    position: integer('position').notNull(),
  },
  (t) => [
    index('doc_database_view_database_idx').on(t.databaseId),
    check(
      'doc_database_view_type_check',
      sql`${t.type} IN ('table', 'list', 'cards', 'kanban', 'calendar', 'chart')`,
    ),
  ],
);

// A person's password vault, sealed in their browser. The server holds no key to it.
export const userVault = pgTable('user_vault', {
  userId: text('user_id')
    .primaryKey()
    .references(() => user.id, { onDelete: 'cascade' }),
  file: jsonb('file').$type<Record<string, unknown>>().notNull(),
  // Raised by every save, so a save made from an older copy is refused.
  version: integer('version').notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

// The copies a save replaced, so a vault overwritten by mistake or by someone else can be
// put back. Sealed like the vault itself.
export const userVaultHistory = pgTable(
  'user_vault_history',
  {
    id: serial('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    version: integer('version').notNull(),
    file: jsonb('file').$type<Record<string, unknown>>().notNull(),
    savedAt: timestamp('saved_at', { withTimezone: true }).notNull(),
  },
  (t) => [index('user_vault_history_user_idx').on(t.userId, t.version)],
);

// A limit on what the agents of a workspace spend on models in a calendar period (UTC):
// all of it, one team, one project, or each person.
export const agentBudget = pgTable(
  'agent_budget',
  {
    id: serial('id').primaryKey(),
    workspaceId: integer('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    // 'workspace', 'team', 'project' or 'person'.
    scope: text('scope').notNull(),
    teamId: integer('team_id').references(() => team.id, { onDelete: 'cascade' }),
    projectId: integer('project_id').references(() => project.id, { onDelete: 'cascade' }),
    // 'day', 'week' or 'month'.
    period: text('period').notNull(),
    limitUsd: doublePrecision('limit_usd').notNull(),
    // The first day of the period the owner was last warned about.
    warnedPeriod: date('warned_period'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique('agent_budget_unique')
      .on(t.workspaceId, t.scope, t.teamId, t.projectId, t.period)
      .nullsNotDistinct(),
  ],
);

// What each agent run spent, kept apart from the trace it is read from, which is deleted
// after the retention window. The team, project and person carry no foreign keys: what was
// spent stays spent after they are deleted.
export const agentSpendRun = pgTable(
  'agent_spend_run',
  {
    traceId: text('trace_id').primaryKey(),
    workspaceId: integer('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    day: date('day').notNull(),
    teamId: integer('team_id').notNull(),
    projectId: integer('project_id').notNull(),
    // Empty for the project's own work, such as a schedule's run.
    userId: text('user_id').notNull(),
    costUsd: doublePrecision('cost_usd').notNull(),
    // Model calls with no known price, which cost_usd leaves out.
    unpricedCalls: integer('unpriced_calls').notNull(),
  },
  (t) => [index('agent_spend_run_workspace_day_idx').on(t.workspaceId, t.day)],
);

// The request behind a team's own HTTP tool. The configured tool holds its connection and
// is enabled on agents like any other, so deleting that one deletes this.
export const httpTool = pgTable('http_tool', {
  agentToolId: integer('agent_tool_id')
    .primaryKey()
    .references(() => agentTool.id, { onDelete: 'cascade' }),
  title: text('title').notNull(),
  description: text('description').notNull(),
  method: text('method').notNull(),
  path: text('path').notNull(),
  params: jsonb('params').notNull(),
});
