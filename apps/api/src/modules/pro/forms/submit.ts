import { randomBytes } from 'node:crypto';
import { and, count, eq, gt, sql } from 'drizzle-orm';
import { db, project, team } from '@repo/db';
import { formRequest, formRequestFile } from '@repo/db/schema/pro';
import { encryptSecret } from '@repo/crypto';
import { attachmentObjectKey, safeAttachmentFilename } from '@repo/storage';
import { assertAttachmentFileAllowed, storeAttachmentObject } from '#modules/attachments/storage';
import { HttpError } from '#shared/lib';
import { tokenHash } from '../workflows/service';
import { fileType, MAX_FILE_BYTES, MAX_FILES, readAnswers, type FormField } from './fields';
import { openForm } from './open';
import { localeOf } from './words';

const PER_FORM_PER_DAY = 100;
const PER_WORKSPACE_PER_DAY = 300;
// Files of requests nobody has decided count against no quota yet.
const WAITING_BYTES = 200 * 1024 * 1024;
const LOCK_NS = 7_421_003;

const newToken = () => randomBytes(24).toString('base64url');

function textOf(data: FormData, name: string, max: number): string {
  const value = data.get(name);
  const text = typeof value === 'string' ? value.trim() : '';
  if (!text || text.length > max) throw new HttpError(400, `The ${name} is missing or too long`);
  return text;
}

async function readFiles(data: FormData) {
  const files = data.getAll('files').filter((one): one is File => one instanceof File);
  if (files.length > MAX_FILES) throw new HttpError(400, `At most ${MAX_FILES} files`);
  return Promise.all(
    files.map(async (file) => {
      if (file.size > MAX_FILE_BYTES) throw new HttpError(413, 'A file may be up to 5 MB');
      const bytes = Buffer.from(await file.arrayBuffer());
      const contentType = fileType(bytes);
      if (!contentType) throw new HttpError(400, 'Only images and PDF files are accepted');
      await assertAttachmentFileAllowed(bytes.length, contentType);
      return { bytes, contentType, filename: safeAttachmentFilename(file.name) };
    }),
  );
}

// Takes a request in and returns the token of its private link.
export async function submitRequest(
  slug: string,
  data: FormData,
  acceptLanguage: string | null,
): Promise<string> {
  const { form: asked, portal } = await openForm(slug);
  // A field people do not see, so what fills it in is a program. It is told all went well.
  if (data.get('hp_field')) return newToken();

  const name = textOf(data, 'name', 100);
  const email = textOf(data, 'email', 254);
  if (!/^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/.test(email))
    throw new HttpError(400, 'The email is not an address');
  const subject = textOf(data, 'subject', 200);
  const message = textOf(data, 'message', 5000);
  const answered = data.get('answers');
  const answers = readAnswers(
    asked.fields as FormField[],
    typeof answered === 'string' ? answered : '',
  );
  const files = (await readFiles(data)).map((file) => ({
    ...file,
    key: attachmentObjectKey(asked.projectId, 'attachments', null, file.filename),
  }));
  const token = newToken();

  const requestId = await db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(${LOCK_NS}, ${portal.workspaceId})`);
    const lately = gt(formRequest.createdAt, sql`now() - interval '24 hours'`);
    const [{ ofForm }] = await tx
      .select({ ofForm: count() })
      .from(formRequest)
      .where(and(eq(formRequest.formId, asked.id), lately));
    const [{ ofWorkspace }] = await tx
      .select({ ofWorkspace: count() })
      .from(formRequest)
      .innerJoin(project, eq(project.id, formRequest.projectId))
      .innerJoin(team, eq(team.id, project.teamId))
      .where(and(eq(team.workspaceId, portal.workspaceId), lately));
    if (ofForm >= PER_FORM_PER_DAY || ofWorkspace >= PER_WORKSPACE_PER_DAY)
      throw new HttpError(429, 'This form has received enough for today');
    if (files.length > 0) {
      const [{ waiting }] = await tx
        .select({ waiting: sql<number>`coalesce(sum(${formRequestFile.sizeBytes}), 0)::float8` })
        .from(formRequestFile)
        .innerJoin(formRequest, eq(formRequest.id, formRequestFile.requestId))
        .where(eq(formRequest.projectId, asked.projectId));
      const added = files.reduce((total, file) => total + file.bytes.length, 0);
      if (waiting + added > WAITING_BYTES)
        throw new HttpError(429, 'This form takes no more files for now');
    }

    const [row] = await tx
      .insert(formRequest)
      .values({
        projectId: asked.projectId,
        formId: asked.id,
        name,
        email,
        subject,
        message,
        answers,
        locale: localeOf(acceptLanguage),
        tokenHash: tokenHash(token),
        token: encryptSecret(token),
      })
      .returning({ id: formRequest.id });
    if (files.length > 0)
      await tx.insert(formRequestFile).values(
        files.map((file) => ({
          requestId: row!.id,
          s3Key: file.key,
          filename: file.filename,
          contentType: file.contentType,
          sizeBytes: file.bytes.length,
        })),
      );
    return row!.id;
  });

  try {
    for (const file of files) await storeAttachmentObject(file.key, file.bytes, file.contentType);
  } catch (error) {
    // Its file rows lose their request, so the sweep deletes what was stored.
    await db.delete(formRequest).where(eq(formRequest.id, requestId));
    throw error;
  }
  return token;
}
