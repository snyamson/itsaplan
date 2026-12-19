// Tables of the Pro features. They are kept out of ./index.ts and migrated from
// ../../drizzle-pro (drizzle.pro.config.ts), which the migrate step applies after the
// core's as the build's own migrations, so the core's migration history stays upstream's.
import {
  bigserial,
  boolean,
  check,
  customType,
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
import { decryptSecret, encryptSecret } from '@repo/crypto';
import { agentRun, agentTool, issue, project, projectDocument, team, workspace } from './app';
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

// A file of custom AI tools an instance owner uploaded, written with @itsaplan/tools. `tools`
// is what the file declared when it was read: { name, label, description, inputSchema } for
// each, the schema as JSON Schema. A team uses its tools only once it is granted the file.
export const customToolPackage = pgTable('custom_tool_package', {
  id: serial('id').primaryKey(),
  name: text('name').notNull().unique(),
  source: text('source').notNull(),
  tools: jsonb('tools').notNull(),
  uploadedByUserId: text('uploaded_by_user_id').references(() => user.id, {
    onDelete: 'set null',
  }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const customToolGrant = pgTable(
  'custom_tool_grant',
  {
    packageId: integer('package_id')
      .notNull()
      .references(() => customToolPackage.id, { onDelete: 'cascade' }),
    teamId: integer('team_id')
      .notNull()
      .references(() => team.id, { onDelete: 'cascade' }),
  },
  (t) => [primaryKey({ columns: [t.packageId, t.teamId] })],
);

// Agents that work one after another, each on the result of the one before. `trigger` is
// what starts it beside a member: 'manual' (nothing), 'cron', 'webhook' or an issue event.
export const workflow = pgTable(
  'workflow',
  {
    id: serial('id').primaryKey(),
    projectId: integer('project_id')
      .notNull()
      .references(() => project.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    // The steps in order: { agentId, task, backTo? }. A step with backTo reviews, and can
    // send the work back to that earlier step.
    steps: jsonb('steps').notNull(),
    status: text('status').notNull().default('active'),
    trigger: text('trigger').notNull().default('manual'),
    // The issue filter of an event trigger and the runs per 24 hours of any automatic one.
    options: jsonb('options').notNull().default({}),
    cron: text('cron'),
    nextRunAt: timestamp('next_run_at', { withTimezone: true }),
    // SHA-256 of the token in the webhook's address.
    webhookHash: text('webhook_hash').unique(),
    // Whose right to give the agents tasks an automatic start runs on.
    savedByUserId: text('saved_by_user_id').references(() => user.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('workflow_project_idx').on(t.projectId), index('workflow_due_idx').on(t.nextRunAt)],
);

export const workflowRun = pgTable(
  'workflow_run',
  {
    id: serial('id').primaryKey(),
    workflowId: integer('workflow_id')
      .notNull()
      .references(() => workflow.id, { onDelete: 'cascade' }),
    status: text('status').notNull().default('running'),
    // 'manual', 'cron', 'webhook' or the issue event.
    trigger: text('trigger').notNull(),
    // The steps as they were at the start, so an edit leaves a run under way as it is.
    steps: jsonb('steps').notNull(),
    issueId: integer('issue_id').references(() => issue.id, { onDelete: 'set null' }),
    // What the start handed to the first step: the issue event or the webhook's body.
    input: text('input').notNull().default(''),
    error: text('error'),
    startedByUserId: text('started_by_user_id').references(() => user.id, {
      onDelete: 'set null',
    }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    finishedAt: timestamp('finished_at', { withTimezone: true }),
  },
  (t) => [index('workflow_run_workflow_idx').on(t.workflowId, t.createdAt)],
);

// One agent run of a workflow run. A step sent back to has one row per round.
export const workflowRunStep = pgTable(
  'workflow_run_step',
  {
    id: serial('id').primaryKey(),
    runId: integer('run_id')
      .notNull()
      .references(() => workflowRun.id, { onDelete: 'cascade' }),
    stepIndex: integer('step_index').notNull(),
    agentId: integer('agent_id').notNull(),
    // Null once the agent run is deleted with its agent or issue.
    agentRunId: integer('agent_run_id').references(() => agentRun.id, { onDelete: 'set null' }),
    // 'running', 'success', 'sent_back', 'failed' or 'canceled'.
    status: text('status').notNull().default('running'),
    got: text('got').notNull(),
    output: text('output'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    finishedAt: timestamp('finished_at', { withTimezone: true }),
  },
  (t) => [
    index('workflow_run_step_run_idx').on(t.runId),
    index('workflow_run_step_agent_run_idx').on(t.agentRunId),
  ],
);

// A public request form of a project. The slug is the address people fill it in at.
export const form = pgTable(
  'form',
  {
    id: serial('id').primaryKey(),
    projectId: integer('project_id')
      .notNull()
      .references(() => project.id, { onDelete: 'cascade' }),
    slug: text('slug').notNull().unique(),
    name: text('name').notNull(),
    intro: text('intro').notNull().default(''),
    // The questions asked beside name, email, subject and message.
    fields: jsonb('fields').notNull(),
    active: boolean('active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('form_project_idx').on(t.projectId)],
);

// What someone without an account sent in. It stays when its form is deleted.
export const formRequest = pgTable(
  'form_request',
  {
    id: serial('id').primaryKey(),
    projectId: integer('project_id')
      .notNull()
      .references(() => project.id, { onDelete: 'cascade' }),
    formId: integer('form_id').references(() => form.id, { onDelete: 'set null' }),
    // 'waiting', 'accepted', 'merged' or 'declined'. A snoozed one is waiting until a date.
    status: text('status').notNull().default('waiting'),
    snoozedUntil: timestamp('snoozed_until', { withTimezone: true }),
    name: text('name').notNull(),
    email: text('email').notNull(),
    subject: text('subject').notNull(),
    message: text('message').notNull(),
    answers: jsonb('answers').notNull(),
    // The language of the sender's browser, for the emails they get.
    locale: text('locale').notNull(),
    // The private link: found by the hash, rebuilt for an email from the encrypted token.
    tokenHash: text('token_hash').notNull().unique(),
    token: jsonb('token').notNull(),
    issueId: integer('issue_id').references(() => issue.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    decidedAt: timestamp('decided_at', { withTimezone: true }),
  },
  (t) => [
    index('form_request_project_idx').on(t.projectId, t.status, t.createdAt),
    index('form_request_issue_idx').on(t.issueId),
  ],
);

export const formRequestMessage = pgTable(
  'form_request_message',
  {
    id: serial('id').primaryKey(),
    requestId: integer('request_id')
      .notNull()
      .references(() => formRequest.id, { onDelete: 'cascade' }),
    // The sender's own message, or one of the team.
    fromSender: boolean('from_sender').notNull(),
    authorName: text('author_name').notNull(),
    body: text('body').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('form_request_message_request_idx').on(t.requestId)],
);

// A file waiting with its request. A row left without one has an object still to delete.
export const formRequestFile = pgTable(
  'form_request_file',
  {
    id: serial('id').primaryKey(),
    requestId: integer('request_id').references(() => formRequest.id, { onDelete: 'set null' }),
    s3Key: text('s3_key').notNull(),
    filename: text('filename').notNull(),
    contentType: text('content_type').notNull(),
    sizeBytes: integer('size_bytes').notNull(),
  },
  (t) => [index('form_request_file_request_idx').on(t.requestId)],
);

// A workspace's public side. Without a row its forms and portal do not open.
export const workspacePortal = pgTable('workspace_portal', {
  workspaceId: integer('workspace_id')
    .primaryKey()
    .references(() => workspace.id, { onDelete: 'cascade' }),
  enabled: boolean('enabled').notNull().default(false),
  name: text('name').notNull().default(''),
  address: text('address').unique(),
  // { key, contentType } of the stored image.
  logoLight: jsonb('logo_light'),
  logoDark: jsonb('logo_dark'),
});

// A text the database holds encrypted: the code reads and writes the plain text.
const encryptedText = customType<{ data: string; driverData: string }>({
  dataType: () => 'text',
  toDriver: (value) => JSON.stringify(encryptSecret(value)),
  fromDriver: (value) => decryptSecret(JSON.parse(value)),
});

// A workspace's identity provider. The columns are the ones better-auth's single sign-on
// plugin reads by name, which is why they are not named as the rest are; the plugin's own
// registration paths are shut, and ../../api/src/modules/pro/sso writes the rows. The OIDC
// settings hold the client secret, so they are kept encrypted. Only a verified domain can
// sign anyone in, and one workspace holds a domain at a time.
export const ssoProvider = pgTable('sso_provider', {
  id: text('id').primaryKey(),
  // Never null in a row this build writes. The plugin checks its table for columns it
  // never fills, so the column cannot say not null.
  workspaceId: integer('workspace_id')
    .unique()
    .references(() => workspace.id, { onDelete: 'cascade' }),
  issuer: text('issuer').notNull(),
  oidcConfig: encryptedText('oidc_config'),
  samlConfig: text('saml_config'),
  userId: text('user_id').notNull(),
  providerId: text('provider_id').notNull().unique(),
  organizationId: text('organization_id'),
  // The verified domain. Until then a placeholder no address matches, so a claim that has
  // not been proven never answers a sign-in that looks the domain up.
  domain: text('domain').notNull().unique(),
  pendingDomain: text('pending_domain'),
  domainVerified: boolean('domain_verified').notNull().default(false),
  // What the owner puts in the domain's DNS to prove it is theirs.
  domainToken: text('domain_token'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

// A page a new page starts from, or a block "/" puts into a page. Its content is the editor's
// JSON, kept as written so it is read with the editor of the day.
export const documentTemplate = pgTable(
  'document_template',
  {
    id: serial('id').primaryKey(),
    workspaceId: integer('workspace_id')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade' }),
    // 'page' or 'block'.
    kind: text('kind').notNull(),
    name: text('name').notNull(),
    content: jsonb('content').notNull(),
    createdByUserId: text('created_by_user_id').references(() => user.id, {
      onDelete: 'set null',
    }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('document_template_workspace_idx').on(t.workspaceId, t.kind)],
);

// The Claude Code sign-in of the instance, one row. `files` holds the files the CLI keeps in
// its config folder, as JSON by name, so the sign-in survives a restart and a new container.
export const claudeCodeLogin = pgTable('claude_code_login', {
  id: integer('id').primaryKey().default(1),
  files: encryptedText('files').notNull(),
  email: text('email'),
  expiresAt: timestamp('expires_at', { withTimezone: true }),
  connectedByUserId: text('connected_by_user_id').references(() => user.id, {
    onDelete: 'set null',
  }),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});
