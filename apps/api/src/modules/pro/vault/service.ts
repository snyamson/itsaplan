import { db } from '@repo/db';
import { userVault, userVaultHistory } from '@repo/db/schema/pro';
import { and, desc, eq, sql } from 'drizzle-orm';
import { HttpError } from '#shared/lib';
import type { saveVaultBody } from './model';

type VaultFile = (typeof saveVaultBody.static)['file'];
type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

const NEWEST_COPIES = 10;
const DAILY_COPIES_FOR_DAYS = 30;

export async function getVault(userId: string) {
  const [row] = await db.select().from(userVault).where(eq(userVault.userId, userId));
  return row ? { version: row.version, file: row.file as VaultFile } : { version: 0, file: null };
}

// Keeps the newest copies, and the first copy of each recent day. Saving many times in a row
// therefore cannot push out what the vault held on earlier days or at the start of this one.
async function prune(tx: Tx, userId: string) {
  await tx.execute(sql`
    DELETE FROM user_vault_history WHERE user_id = ${userId}
      AND id NOT IN (
        SELECT id FROM user_vault_history WHERE user_id = ${userId}
        ORDER BY version DESC LIMIT ${NEWEST_COPIES}
      )
      AND id NOT IN (
        SELECT DISTINCT ON (saved_at::date) id FROM user_vault_history
        WHERE user_id = ${userId}
          AND saved_at > now() - make_interval(days => ${DAILY_COPIES_FOR_DAYS})
        ORDER BY saved_at::date, saved_at, version
      )
  `);
}

// Writes only over the version the caller read; 0 writes only where there is none.
export async function saveVault(userId: string, version: number, file: VaultFile) {
  const next = version + 1;
  const changed = new HttpError(409, 'The vault was changed somewhere else');
  await db.transaction(async (tx) => {
    if (version === 0) {
      const written = await tx
        .insert(userVault)
        .values({ userId, file, version: next })
        .onConflictDoNothing()
        .returning({ version: userVault.version });
      if (written.length === 0) throw changed;
      return;
    }
    const [current] = await tx
      .select()
      .from(userVault)
      .where(and(eq(userVault.userId, userId), eq(userVault.version, version)))
      .for('update');
    if (!current) throw changed;
    await tx.insert(userVaultHistory).values({
      userId,
      version: current.version,
      file: current.file,
      savedAt: current.updatedAt,
    });
    await tx
      .update(userVault)
      .set({ file, version: next, updatedAt: new Date() })
      .where(eq(userVault.userId, userId));
    await prune(tx, userId);
  });
  return { version: next };
}

export async function listVaultCopies(userId: string) {
  const copies = await db
    .select({ version: userVaultHistory.version, savedAt: userVaultHistory.savedAt })
    .from(userVaultHistory)
    .where(eq(userVaultHistory.userId, userId))
    .orderBy(desc(userVaultHistory.version));
  return copies.map((copy) => ({ version: copy.version, savedAt: copy.savedAt.toISOString() }));
}

export async function getVaultCopy(userId: string, version: number) {
  const [row] = await db
    .select({ file: userVaultHistory.file })
    .from(userVaultHistory)
    .where(and(eq(userVaultHistory.userId, userId), eq(userVaultHistory.version, version)));
  if (!row) throw new HttpError(404, 'No such copy');
  return { file: row.file as VaultFile };
}
