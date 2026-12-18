import {
  and,
  asc,
  count,
  desc,
  eq,
  gt,
  inArray,
  isNull,
  lte,
  notInArray,
  or,
  sql,
} from 'drizzle-orm';
import {
  db,
  issue,
  project,
  projectColumn,
  team,
  teamWorkspaceId,
  user,
  workspace,
} from '@repo/db';
import { form, formRequest, formRequestFile, formRequestMessage } from '@repo/db/schema/pro';
import { decryptSecret, type EncryptedSecret } from '@repo/crypto';
import { createAttachment } from '#modules/attachments/service';
import {
  assertAttachmentStorageCapacity,
  deleteAttachmentObject,
} from '#modules/attachments/storage';
import { createComment } from '#modules/issues/activity';
import { createIssue } from '#modules/issues/service';
import type { ProjectRow } from '#modules/projects/service';
import { projectRefSql } from '#modules/teams/ref';
import { readableProjectIds } from '#shared/access';
import { HttpError, iso } from '#shared/lib';
import { sendReplyEmail } from './email';
import { asPlainMarkdown, requestMarkdown, type Answer } from './fields';
import { getPortal } from './portal';

export const REQUEST_SOURCE = 'form';
export type Tab = 'waiting' | 'snoozed' | 'in_progress' | 'decided';
const OPEN = ['waiting', 'in_progress'];
type Row = typeof formRequest.$inferSelect;

const view = (row: Row) => ({
  id: row.id,
  status: row.status,
  name: row.name,
  email: row.email,
  subject: row.subject,
  issueId: row.issueId,
  snoozedUntil: row.snoozedUntil ? iso(row.snoozedUntil) : null,
  createdAt: iso(row.createdAt),
});

const snoozed = () => gt(formRequest.snoozedUntil, sql`now()`);
const tabs = {
  waiting: () =>
    and(
      eq(formRequest.status, 'waiting'),
      or(isNull(formRequest.snoozedUntil), lte(formRequest.snoozedUntil, sql`now()`)),
    ),
  snoozed: () => and(eq(formRequest.status, 'waiting'), snoozed()),
  in_progress: () => eq(formRequest.status, 'in_progress'),
  decided: () => notInArray(formRequest.status, OPEN),
};

export async function listRequests(
  projectId: number,
  tab: Tab,
  window: { limit: number; offset: number },
) {
  const where = and(eq(formRequest.projectId, projectId), tabs[tab]());
  const rows = await db
    .select()
    .from(formRequest)
    .where(where)
    .orderBy(desc(formRequest.createdAt), desc(formRequest.id))
    .limit(window.limit)
    .offset(window.offset);
  const [{ total }] = await db.select({ total: count() }).from(formRequest).where(where);
  return { items: rows.map(view), total };
}

// The requests of every project the person handles requests in, narrowed to a workspace or to
// the projects named, each with the project it came in through.
export async function listRequestsAcross(
  userId: string,
  tab: Tab,
  scope: { workspaceId?: number; projectIds?: number[] },
  window: { limit: number; offset: number },
) {
  let named = scope.projectIds;
  if (scope.workspaceId !== undefined) {
    const inWorkspace = (
      await db
        .select({ id: project.id })
        .from(project)
        .innerJoin(team, eq(team.id, project.teamId))
        .where(eq(team.workspaceId, scope.workspaceId))
    ).map((row) => row.id);
    named = named ? named.filter((id) => inWorkspace.includes(id)) : inWorkspace;
  }
  if (named?.length === 0) return { items: [], total: 0 };
  const ids = await readableProjectIds(userId, [['work_items', 'edit']], { projectIds: named });
  if (ids.length === 0) return { items: [], total: 0 };
  const where = and(inArray(formRequest.projectId, ids), tabs[tab]());
  const rows = await db
    .select({ request: formRequest, projectKey: projectRefSql })
    .from(formRequest)
    .innerJoin(project, eq(project.id, formRequest.projectId))
    .innerJoin(team, eq(team.id, project.teamId))
    .where(where)
    .orderBy(desc(formRequest.createdAt), desc(formRequest.id))
    .limit(window.limit)
    .offset(window.offset);
  const [{ total }] = await db.select({ total: count() }).from(formRequest).where(where);
  return {
    items: rows.map((row) => ({
      ...view(row.request),
      projectId: row.request.projectId,
      projectKey: row.projectKey,
    })),
    total,
  };
}

async function find(projectId: number, id: number): Promise<Row> {
  const [row] = await db
    .select()
    .from(formRequest)
    .where(and(eq(formRequest.id, id), eq(formRequest.projectId, projectId)));
  if (!row) throw new HttpError(404, 'Request not found');
  return row;
}

export const messagesOf = async (requestId: number) =>
  (
    await db
      .select()
      .from(formRequestMessage)
      .where(eq(formRequestMessage.requestId, requestId))
      .orderBy(asc(formRequestMessage.id))
  ).map((row) => ({
    id: row.id,
    fromSender: row.fromSender,
    authorName: row.authorName,
    body: row.body,
    createdAt: iso(row.createdAt),
  }));

const filesOf = (requestId: number) =>
  db
    .select()
    .from(formRequestFile)
    .where(eq(formRequestFile.requestId, requestId))
    .orderBy(asc(formRequestFile.id));

export async function getRequest(projectId: number, id: number) {
  const row = await find(projectId, id);
  const [asked] = row.formId
    ? await db.select({ name: form.name }).from(form).where(eq(form.id, row.formId))
    : [];
  const [filed] = row.issueId
    ? await db.select({ number: issue.sequenceNumber }).from(issue).where(eq(issue.id, row.issueId))
    : [];
  return {
    ...view(row),
    issueNumber: filed?.number ?? null,
    form: asked?.name ?? null,
    message: row.message,
    answers: row.answers as Answer[],
    messages: await messagesOf(row.id),
    files: (await filesOf(row.id)).map((file) => ({
      id: file.id,
      filename: file.filename,
      sizeBytes: file.sizeBytes,
    })),
  };
}

export async function getRequestFile(projectId: number, id: number, fileId: number) {
  await find(projectId, id);
  const file = (await filesOf(id)).find((one) => one.id === fileId);
  if (!file) throw new HttpError(404, 'File not found');
  return file;
}

// The answer is kept and shown on the private link even when no email can be sent.
export async function replyToRequest(
  project: ProjectRow,
  id: number,
  body: string,
  authorId: string,
) {
  const row = await find(project.id, id);
  const text = body.trim();
  if (!text) throw new HttpError(400, 'The reply is empty');
  const [author] = await db.select({ name: user.name }).from(user).where(eq(user.id, authorId));
  await db
    .insert(formRequestMessage)
    .values({ requestId: row.id, fromSender: false, authorName: author!.name, body: text });
  // So the issue holds both sides. Quiet: what is written to the sender mentions nobody.
  if (row.issueId)
    await createComment({ issueId: row.issueId, actorUserId: authorId, body: text, quiet: true });
  const workspaceId = await teamWorkspaceId(project.teamId, db);
  const portal = await getPortal(workspaceId);
  const [owning] = await db
    .select({ name: workspace.name })
    .from(workspace)
    .where(eq(workspace.id, workspaceId));
  const emailed =
    portal.enabled &&
    (await sendReplyEmail({
      to: row.email,
      locale: row.locale,
      name: portal.name || owning!.name,
      subject: row.subject,
      body: text,
      token: decryptSecret(row.token as EncryptedSecret),
    }));
  return { emailed };
}

export async function snoozeRequest(projectId: number, id: number, until: string | null) {
  const date = until ? new Date(until) : null;
  if (date && !(date.getTime() > Date.now()))
    throw new HttpError(400, 'Snooze until a date to come');
  const [row] = await db
    .update(formRequest)
    .set({ snoozedUntil: date })
    .where(
      and(
        eq(formRequest.id, id),
        eq(formRequest.projectId, projectId),
        eq(formRequest.status, 'waiting'),
      ),
    )
    .returning();
  if (!row) throw new HttpError(409, 'This request is not waiting');
  return view(row);
}

// A request someone has taken on stays out of the waiting list until it is decided.
export async function startRequest(projectId: number, id: number) {
  const [row] = await db
    .update(formRequest)
    .set({ status: 'in_progress', snoozedUntil: null })
    .where(
      and(
        eq(formRequest.id, id),
        eq(formRequest.projectId, projectId),
        eq(formRequest.status, 'waiting'),
      ),
    )
    .returning();
  if (!row) throw new HttpError(409, 'This request is not waiting');
  return view(row);
}

// Moves a waiting request to its decision, so that of two people deciding at once one does.
async function decide(projectId: number, id: number, status: string, issueId?: number) {
  const [row] = await db
    .update(formRequest)
    .set({ status, issueId, decidedAt: new Date(), snoozedUntil: null })
    .where(
      and(
        eq(formRequest.id, id),
        eq(formRequest.projectId, projectId),
        inArray(formRequest.status, OPEN),
      ),
    )
    .returning();
  if (row) return row;
  await find(projectId, id);
  throw new HttpError(409, 'This request is already decided');
}

const undo = (id: number) =>
  db
    .update(formRequest)
    .set({ status: 'waiting', issueId: null, decidedAt: null })
    .where(eq(formRequest.id, id));

async function assertRoom(projectId: number, requestId: number) {
  const bytes = (await filesOf(requestId)).reduce((total, file) => total + file.sizeBytes, 0);
  if (bytes > 0) await assertAttachmentStorageCapacity(projectId, bytes);
}

// The files become the issue's attachments, the objects stay where they are.
async function moveFiles(projectId: number, requestId: number, issueId: number) {
  for (const file of await filesOf(requestId)) {
    await createAttachment({
      projectId,
      issueId,
      s3Key: file.s3Key,
      filename: file.filename,
      contentType: file.contentType,
      sizeBytes: file.sizeBytes,
    });
    await db.delete(formRequestFile).where(eq(formRequestFile.id, file.id));
  }
}

// What was already said, kept on the issue without telling anyone of it again.
async function keepThread(requestId: number, issueId: number) {
  for (const message of await messagesOf(requestId))
    await createComment({
      issueId,
      body: asPlainMarkdown(message.body),
      authorName: message.authorName,
      authorSource: REQUEST_SOURCE,
      quiet: true,
    });
}

export async function acceptRequest(project: ProjectRow, id: number) {
  await find(project.id, id);
  await assertRoom(project.id, id);
  const [column] = await db
    .select({ id: projectColumn.id })
    .from(projectColumn)
    .where(eq(projectColumn.projectId, project.id))
    .orderBy(asc(projectColumn.position))
    .limit(1);
  if (!column) throw new HttpError(409, 'The project has no status to file the issue in');

  const row = await decide(project.id, id, 'accepted');
  let created;
  try {
    // Filed as written from outside: its mentions reach nobody.
    created = await createIssue(
      project,
      { columnId: column.id, title: row.subject, description: requestMarkdown(row) },
      { system: row.name, source: REQUEST_SOURCE },
    );
  } catch (error) {
    await undo(id);
    throw error;
  }
  await db.update(formRequest).set({ issueId: created.id }).where(eq(formRequest.id, id));
  await moveFiles(project.id, id, created.id);
  await keepThread(id, created.id);
  return view({ ...row, issueId: created.id });
}

export async function mergeRequest(project: ProjectRow, id: number, issueId: number) {
  await find(project.id, id);
  const [target] = await db
    .select({ id: issue.id })
    .from(issue)
    .where(and(eq(issue.id, issueId), eq(issue.projectId, project.id)));
  if (!target) throw new HttpError(404, 'Issue not found');
  await assertRoom(project.id, id);

  const row = await decide(project.id, id, 'merged', issueId);
  await createComment({
    issueId,
    body: `**${asPlainMarkdown(row.subject)}**\n\n${requestMarkdown(row)}`,
    authorName: row.name,
    authorSource: REQUEST_SOURCE,
  });
  await moveFiles(project.id, id, issueId);
  await keepThread(id, issueId);
  return view(row);
}

export async function declineRequest(projectId: number, id: number) {
  const row = await decide(projectId, id, 'declined');
  for (const file of await filesOf(id)) {
    await deleteAttachmentObject(file.s3Key);
    await db.delete(formRequestFile).where(eq(formRequestFile.id, file.id));
  }
  return view(row);
}
