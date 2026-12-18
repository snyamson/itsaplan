import { db, documentComment, documentCommentGuest, projectDocument } from '@repo/db';
import { user } from '@repo/db/schema';
import { and, asc, desc, eq, ilike, inArray, isNull, or, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { HttpError, iso } from '#shared/lib';
import { addedMentionHandles, parseMentionHandles } from '#shared/mentions';
import { collaborationSchema } from './collaboration-schema';
import { lockVisibleDocument } from './collaboration';
import { documentVisibleTo } from './access';
import { notifyGuestDocumentComment } from '#modules/notifications/service';
import { fanOutCommentMentions } from './mentions';
import { inSpaces, spaceReaderIds, type DocumentSpace } from './space';

// The open threads that wait for the user: on a live page they can open, the last message is
// someone else's, and the thread mentions the user or the user wrote in it. Newest first.
export async function listDocumentThreadsForUser(spaces: DocumentSpace[], userId: string) {
  if (spaces.length === 0) return [];
  const [me] = await db.select({ username: user.username }).from(user).where(eq(user.id, userId));
  const handle = me?.username?.toLowerCase() ?? null;
  const root = alias(documentComment, 'root');
  // The ILIKE only narrows the read; the exact mention check runs on the text below.
  const threads = await db
    .selectDistinct({ id: root.id })
    .from(documentComment)
    .innerJoin(root, eq(root.id, sql`coalesce(${documentComment.parentId}, ${documentComment.id})`))
    .innerJoin(projectDocument, eq(projectDocument.id, documentComment.documentId))
    .where(
      and(
        inSpaces(spaces),
        isNull(projectDocument.archivedAt),
        documentVisibleTo(userId),
        isNull(root.resolvedAt),
        eq(root.orphaned, false),
        or(
          eq(documentComment.authorId, userId),
          handle ? ilike(documentComment.body, `%@${handle}%`) : undefined,
        ),
      ),
    );
  if (threads.length === 0) return [];
  const ids = threads.map((thread) => thread.id);
  const rows = await db
    .select({
      id: documentComment.id,
      parentId: documentComment.parentId,
      authorId: documentComment.authorId,
      body: documentComment.body,
      createdAt: documentComment.createdAt,
      authorName: user.name,
      authorImage: user.image,
      guestName: documentCommentGuest.name,
      workspaceId: projectDocument.workspaceId,
      teamId: projectDocument.teamId,
      projectId: projectDocument.projectId,
      documentId: projectDocument.id,
      documentTitle: projectDocument.title,
      documentIcon: projectDocument.icon,
    })
    .from(documentComment)
    .innerJoin(projectDocument, eq(projectDocument.id, documentComment.documentId))
    .leftJoin(user, eq(user.id, documentComment.authorId))
    .leftJoin(documentCommentGuest, eq(documentCommentGuest.commentId, documentComment.id))
    .where(or(inArray(documentComment.id, ids), inArray(documentComment.parentId, ids)))
    .orderBy(asc(documentComment.createdAt), asc(documentComment.id));
  const byThread = new Map<string, typeof rows>();
  for (const row of rows) {
    const id = row.parentId ?? row.id;
    byThread.set(id, [...(byThread.get(id) ?? []), row]);
  }
  const mentions = (body: string) => handle !== null && parseMentionHandles(body).includes(handle);
  return [...byThread]
    .flatMap(([threadId, messages]) => {
      const last = messages.at(-1)!;
      if (last.authorId === userId) return [];
      if (!messages.some((m) => m.authorId === userId || mentions(m.body))) return [];
      return [
        {
          threadId,
          workspaceId: last.workspaceId,
          teamId: last.teamId,
          projectId: last.projectId,
          documentId: last.documentId,
          documentTitle: last.documentTitle,
          documentIcon: last.documentIcon,
          authorId: last.authorId,
          authorName: last.authorName ?? last.guestName,
          authorImage: last.authorImage,
          guest: last.guestName !== null,
          body: last.body,
          kind: mentions(last.body) ? ('mention' as const) : ('reply' as const),
          createdAt: last.createdAt,
        },
      ];
    })
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
    .map((thread) => ({ ...thread, createdAt: iso(thread.createdAt) }));
}

// A person with a public link has no account: `viewer` is then the hash of the key their
// browser holds, which marks the comments that browser wrote as its own.
export async function listDocumentComments(
  space: DocumentSpace,
  documentId: number,
  userId: string | null,
  viewer?: { guestKeyHash: string },
) {
  return db.transaction(async (tx) => {
    const document = await lockVisibleDocument(tx, space, documentId, userId);
    const resolver = alias(user, 'resolver');
    const rows = await tx
      .select({
        comment: documentComment,
        authorName: user.name,
        resolvedByName: resolver.name,
        guestKeyHash: documentCommentGuest.keyHash,
        guestName: documentCommentGuest.name,
      })
      .from(documentComment)
      .leftJoin(user, eq(documentComment.authorId, user.id))
      .leftJoin(resolver, eq(documentComment.resolvedByUserId, resolver.id))
      .leftJoin(documentCommentGuest, eq(documentCommentGuest.commentId, documentComment.id))
      .where(eq(documentComment.documentId, documentId))
      .orderBy(asc(documentComment.createdAt));
    return rows.map(
      ({
        comment: { resolvedByUserId: _resolver, ...comment },
        authorName,
        resolvedByName,
        guestKeyHash,
        guestName,
      }) => ({
        ...comment,
        documentVersion: document.version,
        // Someone with a link is told the members' names, not their ids.
        authorId: userId === null ? null : comment.authorId,
        authorName: authorName ?? guestName,
        // The hash never leaves the api: the response says only whether it is the viewer's.
        guest: guestKeyHash !== null,
        mine:
          guestKeyHash !== null
            ? guestKeyHash === viewer?.guestKeyHash
            : userId !== null && comment.authorId === userId,
        resolvedByName,
        createdAt: comment.createdAt.toISOString(),
        updatedAt: comment.updatedAt.toISOString(),
        resolvedAt: comment.resolvedAt?.toISOString() ?? null,
      }),
    );
  });
}
export async function addDocumentComment(
  space: DocumentSpace,
  documentId: number,
  userId: string | null,
  input: {
    body: string;
    parentId?: string;
    quote?: string;
    from?: number;
    to?: number;
    version?: number;
  },
  guest?: { keyHash: string; name: string },
) {
  const { comment, answeredUserId } = await db.transaction(async (tx) => {
    const document = await lockVisibleDocument(tx, space, documentId, userId);
    if (document.archivedAt) throw new HttpError(409, 'Archived documents cannot be commented on');
    if (!input.body.trim()) throw new HttpError(400, 'A comment cannot be empty');
    // A reply answers the comment just before it in the thread.
    let answeredUserId: string | null = null;
    if (input.parentId) {
      const [parent] = await tx
        .select()
        .from(documentComment)
        .where(
          and(eq(documentComment.id, input.parentId), eq(documentComment.documentId, documentId)),
        );
      if (!parent || parent.parentId) throw new HttpError(404, 'Comment thread not found');
      const [previous] = await tx
        .select({ authorId: documentComment.authorId })
        .from(documentComment)
        .where(or(eq(documentComment.id, parent.id), eq(documentComment.parentId, parent.id)))
        .orderBy(desc(documentComment.createdAt), desc(documentComment.id))
        .limit(1);
      answeredUserId = previous?.authorId ?? null;
    } else if (input.quote !== undefined || input.from !== undefined || input.to !== undefined) {
      if (input.version === undefined)
        throw new HttpError(400, 'A new thread needs the document version');
      if (document.version !== input.version)
        throw new HttpError(409, 'The selection changed. Select the text again.');
      if (
        input.from === undefined ||
        input.to === undefined ||
        input.from >= input.to ||
        !input.quote?.trim()
      )
        throw new HttpError(400, 'Select text to comment on');
      if (!document.contentJson) throw new HttpError(409, 'Save the document first');
      const node = collaborationSchema.nodeFromJSON(document.contentJson);
      if (
        input.to > node.content.size ||
        node.textBetween(input.from, input.to, '\n').slice(0, 2000) !== input.quote
      )
        throw new HttpError(409, 'The selected text changed');
    }
    const [comment] = await tx
      .insert(documentComment)
      .values({
        documentId,
        authorId: userId,
        body: input.body.trim(),
        parentId: input.parentId ?? null,
        quote: input.parentId ? '' : (input.quote ?? ''),
        from: input.parentId ? null : (input.from ?? null),
        to: input.parentId ? null : (input.to ?? null),
      })
      .returning({ id: documentComment.id, body: documentComment.body });
    if (guest) {
      await tx
        .insert(documentCommentGuest)
        .values({ commentId: comment!.id, keyHash: guest.keyHash, name: guest.name });
    }
    return { comment: comment!, answeredUserId };
  });
  // A guest has no account to notify as. What a guest writes starts no agent run and
  // mentions nobody: anyone with the link could otherwise ping any member.
  if (userId !== null)
    await fanOutCommentMentions({
      space,
      documentId,
      comment: { ...comment, authorId: userId },
      handles: parseMentionHandles(comment.body),
      answeredUserId,
    });
  else if (guest)
    await notifyGuestDocumentComment({
      space,
      readerIds: space.projectId === null ? await spaceReaderIds(space) : [],
      documentId,
      documentCommentId: comment.id,
      guestName: guest.name,
      threadAuthorIds: await threadMemberIds(input.parentId),
    });
  return { id: comment.id };
}

// The members who wrote in a thread, so a guest's reply reaches them.
async function threadMemberIds(parentId: string | undefined): Promise<string[]> {
  if (!parentId) return [];
  const rows = await db
    .selectDistinct({ authorId: documentComment.authorId })
    .from(documentComment)
    .where(or(eq(documentComment.id, parentId), eq(documentComment.parentId, parentId)));
  return rows.flatMap((row) => (row.authorId ? [row.authorId] : []));
}

export async function updateDocumentComment(
  space: DocumentSpace,
  documentId: number,
  userId: string | null,
  commentId: string,
  input: { body?: string; resolved?: boolean },
  guestKeyHash?: string,
) {
  const body = input.body?.trim();
  const comment = await db.transaction(async (tx) => {
    await lockVisibleDocument(tx, space, documentId, userId);
    const [comment] = await tx
      .select()
      .from(documentComment)
      .where(and(eq(documentComment.id, commentId), eq(documentComment.documentId, documentId)));
    if (!comment) throw new HttpError(404, 'Comment not found');
    if (body !== undefined && !(await writtenBy(tx, comment, userId, guestKeyHash)))
      throw new HttpError(403, 'Only the author can edit a comment');
    if (body === '') throw new HttpError(400, 'A comment cannot be empty');
    if (input.resolved !== undefined && comment.parentId)
      throw new HttpError(400, 'Resolve the thread, not a reply');
    await tx
      .update(documentComment)
      .set({
        ...(body !== undefined ? { body } : {}),
        ...(input.resolved !== undefined
          ? {
              resolvedAt: input.resolved ? new Date() : null,
              resolvedByUserId: input.resolved ? userId : null,
            }
          : {}),
        updatedAt: new Date(),
      })
      .where(eq(documentComment.id, commentId));
    return comment;
  });
  if (body !== undefined && userId !== null) {
    await fanOutCommentMentions({
      space,
      documentId,
      comment: { id: commentId, body, authorId: userId },
      handles: addedMentionHandles(comment.body, body),
    });
  }
  return { ok: true };
}

// Whether the comment is the caller's: its author, or the browser whose key wrote it. A
// comment whose author is gone has neither, so nobody edits it.
async function writtenBy(
  tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
  comment: typeof documentComment.$inferSelect,
  userId: string | null,
  guestKeyHash: string | undefined,
): Promise<boolean> {
  if (userId !== null) return comment.authorId === userId;
  if (!guestKeyHash) return false;
  const [guest] = await tx
    .select({ keyHash: documentCommentGuest.keyHash })
    .from(documentCommentGuest)
    .where(eq(documentCommentGuest.commentId, comment.id));
  return guest?.keyHash === guestKeyHash;
}
