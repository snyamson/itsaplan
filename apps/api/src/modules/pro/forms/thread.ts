import { and, count, eq, gt, sql } from 'drizzle-orm';
import { db, project, team, workspace } from '@repo/db';
import { formRequest, formRequestMessage, workspacePortal } from '@repo/db/schema/pro';
import { createComment } from '#modules/issues/activity';
import { HttpError, iso } from '#shared/lib';
import { tokenHash } from '../workflows/service';
import { asPlainMarkdown, type Answer } from './fields';
import { messagesOf, REQUEST_SOURCE } from './requests';

const MESSAGES_PER_DAY = 20;

// The request behind a private link, while its workspace's public side is open.
async function byToken(token: string) {
  const [row] = await db
    .select({
      request: formRequest,
      portal: workspacePortal,
      workspaceName: workspace.name,
      archivedAt: project.archivedAt,
    })
    .from(formRequest)
    .innerJoin(project, eq(project.id, formRequest.projectId))
    .innerJoin(team, eq(team.id, project.teamId))
    .innerJoin(workspace, eq(workspace.id, team.workspaceId))
    .innerJoin(workspacePortal, eq(workspacePortal.workspaceId, workspace.id))
    .where(and(eq(formRequest.tokenHash, tokenHash(token)), eq(workspacePortal.enabled, true)));
  if (!row) throw new HttpError(404, 'Not found');
  return row;
}

// What the sender sees: what they sent and what was said, not the issue behind it.
export async function readThread(token: string) {
  const { request, portal, workspaceName } = await byToken(token);
  return {
    subject: request.subject,
    status: request.status,
    message: request.message,
    answers: request.answers as Answer[],
    createdAt: iso(request.createdAt),
    messages: await messagesOf(request.id),
    portal: {
      name: portal.name || workspaceName,
      address: portal.address ?? String(portal.workspaceId),
      logoLight: portal.logoLight != null,
      logoDark: portal.logoDark != null,
    },
  };
}

export async function answerThread(token: string, body: string): Promise<void> {
  const { request, archivedAt } = await byToken(token);
  if (archivedAt || request.status === 'declined')
    throw new HttpError(409, 'This request takes no more messages');
  const text = body.trim();
  if (!text) throw new HttpError(400, 'The message is empty');
  const [{ sent }] = await db
    .select({ sent: count() })
    .from(formRequestMessage)
    .where(
      and(
        eq(formRequestMessage.requestId, request.id),
        eq(formRequestMessage.fromSender, true),
        gt(formRequestMessage.createdAt, sql`now() - interval '24 hours'`),
      ),
    );
  if (sent >= MESSAGES_PER_DAY) throw new HttpError(429, 'Too many messages. Try again later.');

  await db
    .insert(formRequestMessage)
    .values({ requestId: request.id, fromSender: true, authorName: request.name, body: text });
  // A snoozed request comes back when its sender writes.
  await db.update(formRequest).set({ snoozedUntil: null }).where(eq(formRequest.id, request.id));
  if (request.issueId)
    await createComment({
      issueId: request.issueId,
      body: asPlainMarkdown(text),
      authorName: request.name,
      authorSource: REQUEST_SOURCE,
    });
}
