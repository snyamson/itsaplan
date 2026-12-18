import { createHash } from 'node:crypto';
import { db } from '@repo/db';
import { sql } from 'drizzle-orm';
import { HttpError } from '#shared/lib';
import {
  addDocumentComment,
  listDocumentComments,
  updateDocumentComment,
} from '#modules/documents/comments';
import {
  getDocumentSteps,
  openDocumentSession,
  saveDocumentSteps,
} from '#modules/documents/collaboration';
import { sharedDocumentPages } from '#modules/share/service';
import { countVisit, visitorAddress } from '../forms/visitor';
import { fromShared, toShared } from './assets';
import { allows, linkLevel, type LinkLevel } from './level';

// What people with a page's public link may do. Every call looks the link up again, so a
// link that is revoked, expired or closed by a setting stops working at its next request.
// The page must be one the link opens, and the link's level must allow the action.

type Need = LinkLevel;

// Fixed windows of ten minutes per link and address. Typing saves every second or so and
// the editor reads changes every few seconds, so those two have the larger budgets.
const BUDGET = { read: 6000, save: 3000, comment: 120, open: 60 } as const;

export function limit(request: Request, token: string, kind: keyof typeof BUDGET): void {
  countVisit(`guest:${kind}:${token}:${visitorAddress(request.headers)}`, BUDGET[kind]);
}

// The key a visitor's browser keeps to tell its own comments from others'. Only its hash
// is stored.
export function guestKeyHash(headers: Headers): string {
  const key = headers.get('x-guest-key') ?? '';
  if (!/^[A-Za-z0-9_-]{32,100}$/.test(key)) throw new HttpError(400, 'A guest key is needed');
  return createHash('sha256').update(key).digest('hex');
}

// What a guest types as their name: one line, no control characters, at most 60 characters.
function cleanGuestName(name: string): string {
  const clean = name
    .replace(/[\p{Cc}\p{Cf}]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 60);
  if (!clean) throw new HttpError(400, 'A name is needed');
  return clean;
}

async function guestPage(token: string, documentId: number, need: Need) {
  const shared = await sharedDocumentPages(token);
  if (!shared || !shared.pages.some((page) => page.id === documentId))
    throw new HttpError(404, 'Not found');
  const rootId = shared.pages[0]!.id;
  if (!allows(await linkLevel(rootId, token), need))
    throw new HttpError(403, 'This link does not allow that');
  return { project: shared.project, pageIds: shared.pages.map((page) => page.id) };
}

// The level of a link, for the page that shows what a visitor may do.
export async function guestLevel(token: string): Promise<LinkLevel> {
  const shared = await sharedDocumentPages(token);
  if (!shared) throw new HttpError(404, 'Not found');
  return linkLevel(shared.pages[0]!.id, token);
}

// One marker for what a visitor of a page reads: the level, the page, its editing session
// and its comments. It moves when any of them does, so a visitor asks for the marker often
// and reads the rest only when it has moved. The values are not meant to be read.
export async function guestRevision(token: string, documentId: number): Promise<string> {
  const { project } = await guestPage(token, documentId, 'view');
  const level = await guestLevel(token);
  const [row] = await db.execute<{ marker: string }>(sql`
    select concat_ws('.',
      d.version,
      coalesce(s.version, -1),
      (select count(*) from document_comment where document_id = d.id),
      (select coalesce(max(extract(epoch from updated_at)), 0) from document_comment where document_id = d.id)
    ) as marker
    from project_document d
    left join document_collaboration s on s.document_id = d.id
    where d.id = ${documentId} and d.project_id = ${project.id}
  `);
  if (!row) throw new HttpError(404, 'Not found');
  // Hashed, so a reader of a link that only reads learns that something changed, not how many
  // comments the page has.
  return `${level}.${createHash('sha256').update(row.marker).digest('hex').slice(0, 16)}`;
}

export async function guestComments(token: string, documentId: number, headers: Headers) {
  const { project } = await guestPage(token, documentId, 'comment');
  const key = headers.get('x-guest-key');
  return listDocumentComments(
    project.id,
    documentId,
    null,
    key ? { guestKeyHash: guestKeyHash(headers) } : undefined,
  );
}

export async function guestAddComment(
  token: string,
  documentId: number,
  headers: Headers,
  input: Parameters<typeof addDocumentComment>[3] & { guestName: string },
) {
  const { project } = await guestPage(token, documentId, 'comment');
  const { guestName, ...comment } = input;
  return addDocumentComment(project.id, documentId, null, comment, {
    keyHash: guestKeyHash(headers),
    name: cleanGuestName(guestName),
  });
}

export async function guestUpdateComment(
  token: string,
  documentId: number,
  commentId: string,
  headers: Headers,
  input: Parameters<typeof updateDocumentComment>[4],
) {
  const { project } = await guestPage(token, documentId, 'comment');
  return updateDocumentComment(
    project.id,
    documentId,
    null,
    commentId,
    input,
    guestKeyHash(headers),
  );
}

export async function guestSession(token: string, documentId: number) {
  const { project } = await guestPage(token, documentId, 'edit');
  const session = await openDocumentSession(project.id, documentId, null);
  return { ...session, contentJson: toShared(session.contentJson, token) };
}

export async function guestSteps(
  token: string,
  documentId: number,
  epoch: string,
  version: number,
) {
  const { project } = await guestPage(token, documentId, 'edit');
  const result = await getDocumentSteps(project.id, documentId, null, epoch, version);
  return { ...result, steps: toShared(result.steps, token) };
}

export async function guestSave(
  token: string,
  documentId: number,
  input: Parameters<typeof saveDocumentSteps>[3],
) {
  const { project } = await guestPage(token, documentId, 'edit');
  const stored = {
    ...input,
    steps: await fromShared(input.steps, token, project),
    // The visitor's `content` is not stored: the page's Markdown is written from the steps.
    content: null,
  };
  return saveDocumentSteps(project.id, documentId, null, stored);
}
