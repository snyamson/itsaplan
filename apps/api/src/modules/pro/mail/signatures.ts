import { db } from '@repo/db';
import { mailLink, mailSignature } from '@repo/db/schema/pro';
import { and, asc, eq } from 'drizzle-orm';
import { HttpError } from '#shared/lib';
import { engineJson } from './engine';
import { findLink, readFolders, requireMailbox } from './mailbox';

async function requireLink(userId: string) {
  const link = await findLink(userId);
  if (!link) throw new HttpError(404, 'Mail is not connected');
  return link;
}

// The engine keeps one signature of its own, which the old mail app shows. It is kept the
// same as the one chosen for new mail. A failure here is logged and does not undo the save.
async function syncEngine(userId: string): Promise<void> {
  try {
    const link = await requireLink(userId);
    const [chosen] = link.newSignatureId
      ? await db.select().from(mailSignature).where(eq(mailSignature.id, link.newSignatureId))
      : [];
    const mailbox = await requireMailbox(userId);
    const { mailboxId } = await readFolders(mailbox);
    await engineJson(
      mailbox.config,
      mailbox.userId,
      `/api/mailboxes/${encodeURIComponent(mailboxId)}`,
      {
        method: 'PATCH',
        json: { signature: chosen?.html ?? '' },
      },
    );
  } catch (error) {
    console.error('[mail] the engine signature was not updated:', error);
  }
}

export async function listSignatures(userId: string) {
  const link = await requireLink(userId);
  const rows = await db
    .select({ id: mailSignature.id, name: mailSignature.name, html: mailSignature.html })
    .from(mailSignature)
    .where(eq(mailSignature.userId, userId))
    .orderBy(asc(mailSignature.createdAt));
  return { signatures: rows, newId: link.newSignatureId, replyId: link.replySignatureId };
}

export async function createSignature(userId: string, input: { name: string; html: string }) {
  await requireLink(userId);
  const [row] = await db
    .insert(mailSignature)
    .values({ userId, name: input.name.trim(), html: input.html })
    .returning({ id: mailSignature.id });
  return { id: row!.id };
}

export async function updateSignature(
  userId: string,
  id: string,
  patch: { name?: string; html?: string },
): Promise<void> {
  const link = await requireLink(userId);
  const [row] = await db
    .update(mailSignature)
    .set({
      ...(patch.name !== undefined ? { name: patch.name.trim() } : {}),
      ...(patch.html !== undefined ? { html: patch.html } : {}),
      updatedAt: new Date(),
    })
    .where(and(eq(mailSignature.id, id), eq(mailSignature.userId, userId)))
    .returning({ id: mailSignature.id });
  if (!row) throw new HttpError(404, 'Signature not found');
  if (patch.html !== undefined && link.newSignatureId === id) await syncEngine(userId);
}

export async function deleteSignature(userId: string, id: string): Promise<void> {
  const link = await requireLink(userId);
  const [row] = await db
    .delete(mailSignature)
    .where(and(eq(mailSignature.id, id), eq(mailSignature.userId, userId)))
    .returning({ id: mailSignature.id });
  if (!row) throw new HttpError(404, 'Signature not found');
  if (link.newSignatureId === id) await syncEngine(userId);
}

export async function setSignatureDefaults(
  userId: string,
  input: { newId: string | null; replyId: string | null },
): Promise<void> {
  const link = await requireLink(userId);
  for (const id of new Set([input.newId, input.replyId])) {
    if (!id) continue;
    const [own] = await db
      .select({ id: mailSignature.id })
      .from(mailSignature)
      .where(and(eq(mailSignature.id, id), eq(mailSignature.userId, userId)));
    if (!own) throw new HttpError(404, 'Signature not found');
  }
  await db
    .update(mailLink)
    .set({ newSignatureId: input.newId, replySignatureId: input.replyId })
    .where(eq(mailLink.userId, userId));
  if (link.newSignatureId !== input.newId) await syncEngine(userId);
}
