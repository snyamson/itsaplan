import { randomBytes } from 'node:crypto';
import { and, asc, eq, isNull } from 'drizzle-orm';
import { db, project, team, workspace } from '@repo/db';
import { form, workspacePortal } from '@repo/db/schema/pro';
import { trustedOrigins } from '@repo/auth';
import { deleteAttachmentObject, storeAttachmentObject } from '#modules/attachments/storage';
import { HttpError, pgErrorCode } from '#shared/lib';
import { fileType } from './fields';

export type Theme = 'light' | 'dark';
export interface Logo {
  key: string;
  contentType: string;
}

const LOGO_BYTES = 1024 * 1024;
const columnOf = { light: 'logoLight', dark: 'logoDark' } as const;

async function portalRow(workspaceId: number) {
  const [row] = await db
    .select()
    .from(workspacePortal)
    .where(eq(workspacePortal.workspaceId, workspaceId));
  return row;
}

export async function getPortal(workspaceId: number) {
  const row = await portalRow(workspaceId);
  return {
    enabled: row?.enabled ?? false,
    name: row?.name ?? '',
    address: row?.address ?? null,
    link: `${trustedOrigins[0]}/p/${row?.address ?? workspaceId}`,
    logoLight: row?.logoLight != null,
    logoDark: row?.logoDark != null,
  };
}

export async function setPortal(
  workspaceId: number,
  input: { enabled: boolean; name: string; address: string | null },
) {
  const address = input.address?.trim().toLowerCase() || null;
  // A number is the address of the workspace that has it, and 'requests' and 'forms' are
  // the other public pages.
  if (address && (/^\d+$/.test(address) || address === 'requests' || address === 'forms'))
    throw new HttpError(400, 'This address is taken');
  const values = { enabled: input.enabled, name: input.name.trim(), address };
  try {
    await db
      .insert(workspacePortal)
      .values({ workspaceId, ...values })
      .onConflictDoUpdate({ target: workspacePortal.workspaceId, set: values });
  } catch (error) {
    if (pgErrorCode(error) === '23505') throw new HttpError(409, 'This address is taken');
    throw error;
  }
  return getPortal(workspaceId);
}

export async function setLogo(workspaceId: number, theme: Theme, file: File | null) {
  let logo: Logo | null = null;
  if (file) {
    if (file.size > LOGO_BYTES) throw new HttpError(413, 'A logo may be up to 1 MB');
    const bytes = Buffer.from(await file.arrayBuffer());
    const contentType = fileType(bytes);
    if (!contentType?.startsWith('image/'))
      throw new HttpError(400, 'A logo is a PNG, JPEG, WebP or GIF image');
    logo = { key: `portal/${workspaceId}/${randomBytes(16).toString('hex')}`, contentType };
    await storeAttachmentObject(logo.key, bytes, contentType);
  }
  const before = await portalRow(workspaceId);
  await db
    .insert(workspacePortal)
    .values({ workspaceId, [columnOf[theme]]: logo })
    .onConflictDoUpdate({ target: workspacePortal.workspaceId, set: { [columnOf[theme]]: logo } });
  const old = before?.[columnOf[theme]] as Logo | null | undefined;
  if (old) await deleteAttachmentObject(old.key);
  return getPortal(workspaceId);
}

// The open portal at an address: the one set, or the number of a workspace that set none.
export async function openPortal(given: string) {
  const address = given.toLowerCase();
  const [row] = await db
    .select({ portal: workspacePortal, workspaceName: workspace.name })
    .from(workspacePortal)
    .innerJoin(workspace, eq(workspace.id, workspacePortal.workspaceId))
    .where(
      and(
        eq(workspacePortal.enabled, true),
        /^\d{1,9}$/.test(address)
          ? and(eq(workspacePortal.workspaceId, Number(address)), isNull(workspacePortal.address))
          : eq(workspacePortal.address, address),
      ),
    );
  if (!row) throw new HttpError(404, 'Not found');
  return row;
}

export async function publicPortal(address: string) {
  const { portal, workspaceName } = await openPortal(address);
  const forms = await db
    .select({ slug: form.slug, name: form.name, intro: form.intro })
    .from(form)
    .innerJoin(project, eq(project.id, form.projectId))
    .innerJoin(team, eq(team.id, project.teamId))
    .where(
      and(
        eq(team.workspaceId, portal.workspaceId),
        eq(form.active, true),
        isNull(project.archivedAt),
      ),
    )
    .orderBy(asc(form.id));
  return {
    name: portal.name || workspaceName,
    logoLight: portal.logoLight != null,
    logoDark: portal.logoDark != null,
    forms,
  };
}
