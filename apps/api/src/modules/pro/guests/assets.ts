import { db, documentAsset, projectDocument } from '@repo/db';
import { and, eq, inArray } from 'drizzle-orm';
import { documentAssetPath, rewriteAssetUrls } from '#modules/documents/service';
import { HttpError } from '#shared/lib';

const sharedPath = (token: string, publicId: string) =>
  `/media/share/document/${token}/assets/${publicId}/raw`;

// A page stores its images as session-gated addresses, which someone with a link cannot
// load. They get the link's own address for each image instead.
export function toShared<T>(value: T, token: string): T {
  return rewriteAssetUrls(value, null, (_match, _prefix, publicId) => sharedPath(token, publicId));
}

// The other way, for what a guest saves: the page must hold its own addresses, as the link
// address means nothing once the link is gone. An image of another page of the project
// keeps its own address, and one that is not the project's is refused.
export async function fromShared<T>(
  value: T,
  token: string,
  project: { id: number; teamId: number; key: string },
): Promise<T> {
  const text = JSON.stringify(value);
  const pattern = new RegExp(`/media/share/document/${token}/assets/([0-9a-f-]{36})/raw`, 'gi');
  const ids = [...new Set([...text.matchAll(pattern)].map((match) => match[1]!.toLowerCase()))];
  if (ids.length === 0) return value;
  const rows = await db
    .select({ publicId: documentAsset.publicId, documentId: documentAsset.documentId })
    .from(documentAsset)
    .innerJoin(projectDocument, eq(projectDocument.id, documentAsset.documentId))
    .where(and(inArray(documentAsset.publicId, ids), eq(projectDocument.projectId, project.id)));
  const owner = new Map(rows.map((row) => [row.publicId.toLowerCase(), row.documentId]));
  if (ids.some((id) => !owner.has(id))) throw new HttpError(400, 'Unknown image');
  const stored = text.replace(
    pattern,
    (_match, publicId: string) =>
      `/protected-media${documentAssetPath(project, owner.get(publicId.toLowerCase())!, publicId)}`,
  );
  return JSON.parse(stored) as T;
}
