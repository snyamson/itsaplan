import { inArray, isNull, and, eq } from 'drizzle-orm';
import { db } from '@repo/db';
import { formRequest, formRequestFile } from '@repo/db/schema/pro';
import { deleteAttachmentObject } from '#modules/attachments/storage';
import { setActorSources } from '#modules/git/providers';
import { setIssueSources } from '#modules/issues/sources';
import { REQUEST_SOURCE } from './requests';

const SWEEP_MS = 60 * 60_000;

// Returns the call that takes the source away again.
export function installForms(): () => void {
  setActorSources([{ key: REQUEST_SOURCE, label: 'Form' }]);
  setIssueSources(async (ids) => {
    const rows = await db
      .select({ issueId: formRequest.issueId })
      .from(formRequest)
      .where(and(inArray(formRequest.issueId, ids), eq(formRequest.status, 'accepted')));
    return rows.map((row) => ({ issueId: row.issueId!, source: REQUEST_SOURCE }));
  });
  return () => {
    setActorSources();
    setIssueSources();
  };
}

// The files left behind by a request deleted with its project, or one that failed to store.
export async function sweepFiles(): Promise<void> {
  const left = await db
    .select()
    .from(formRequestFile)
    .where(isNull(formRequestFile.requestId))
    .limit(100);
  for (const file of left) {
    await deleteAttachmentObject(file.s3Key);
    await db.delete(formRequestFile).where(eq(formRequestFile.id, file.id));
  }
}

export function startFormSweep(): void {
  setInterval(() => {
    sweepFiles().catch((error) => console.error('[forms] sweep failed:', error));
  }, SWEEP_MS).unref();
}
