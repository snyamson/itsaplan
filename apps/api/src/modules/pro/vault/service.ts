import { db } from '@repo/db';
import { userVault } from '@repo/db/schema/pro';
import { and, eq } from 'drizzle-orm';
import { HttpError } from '#shared/lib';
import type { saveVaultBody } from './model';

type VaultFile = (typeof saveVaultBody.static)['file'];

export async function getVault(userId: string) {
  const [row] = await db.select().from(userVault).where(eq(userVault.userId, userId));
  return row ? { version: row.version, file: row.file as VaultFile } : { version: 0, file: null };
}

// Writes only over the version the caller read; 0 writes only where there is none.
export async function saveVault(userId: string, version: number, file: VaultFile) {
  const next = version + 1;
  const written =
    version === 0
      ? await db
          .insert(userVault)
          .values({ userId, file, version: next })
          .onConflictDoNothing()
          .returning({ version: userVault.version })
      : await db
          .update(userVault)
          .set({ file, version: next, updatedAt: new Date() })
          .where(and(eq(userVault.userId, userId), eq(userVault.version, version)))
          .returning({ version: userVault.version });
  if (written.length === 0) throw new HttpError(409, 'The vault was changed somewhere else');
  return { version: next };
}
