import { and, eq, inArray, like } from 'drizzle-orm';
import { db, agentTool, team } from '@repo/db';
import { customToolGrant, customToolPackage } from '@repo/db/schema/pro';
import { TOOL_NAME_PATTERN } from '@itsaplan/tools';
import { HttpError, iso } from '#shared/lib';
import { describeSource, type DescribedTool } from './runner';

export const CUSTOM_SOURCE = 'custom';
const MAX_SOURCE_BYTES = 200_000;
const FILE_NAME = /^[A-Za-z0-9][A-Za-z0-9._-]{0,80}\.m?ts$/;

type Package = typeof customToolPackage.$inferSelect;

export const toolKeyOf = (packageId: number, tool: string) =>
  `${CUSTOM_SOURCE}:${packageId}:${tool}`;

export function parseToolKey(key: string): { packageId: number; tool: string } | null {
  const [, id, ...rest] = key.split(':');
  const packageId = Number(id);
  return Number.isInteger(packageId) && rest.length > 0
    ? { packageId, tool: rest.join(':') }
    : null;
}

const toolsOf = (row: Package) => row.tools as DescribedTool[];
const summary = ({ name, label, description }: DescribedTool) => ({ name, label, description });

async function view(row: Package) {
  const grants = await db
    .select({ teamId: customToolGrant.teamId })
    .from(customToolGrant)
    .where(eq(customToolGrant.packageId, row.id));
  return {
    id: row.id,
    name: row.name,
    tools: toolsOf(row).map(summary),
    teamIds: grants.map((one) => one.teamId),
    updatedAt: iso(row.updatedAt),
  };
}

export async function listPackages() {
  const rows = await db.select().from(customToolPackage).orderBy(customToolPackage.name);
  return Promise.all(rows.map(view));
}

async function getPackage(id: number): Promise<Package> {
  const [row] = await db.select().from(customToolPackage).where(eq(customToolPackage.id, id));
  if (!row) throw new HttpError(404, 'Custom tool file not found');
  return row;
}

// Reads the tools the file declares by running it once, then keeps the file. A file with the
// name of one already uploaded replaces it: its grants stay, and a tool it no longer has stops
// being offered to the agents that had it.
export async function uploadPackage(userId: string, filename: string, bytes: Uint8Array) {
  if (!FILE_NAME.test(filename)) throw new HttpError(400, 'Name the file like word-count.ts');
  if (bytes.length > MAX_SOURCE_BYTES) throw new HttpError(413, 'The file is over 200 KB');
  const source = new TextDecoder().decode(bytes);
  let tools: DescribedTool[];
  try {
    tools = await describeSource(source);
  } catch (error) {
    throw new HttpError(400, `The file could not be read: ${(error as Error).message}`);
  }
  if (tools.length === 0) throw new HttpError(400, 'The file declares no tool');
  const names = tools.map((tool) => tool.name);
  const bad = names.find((name) => !TOOL_NAME_PATTERN.test(name));
  if (bad) throw new HttpError(400, `The tool name ${bad} needs lowercase letters, digits and _`);
  if (new Set(names).size !== names.length) throw new HttpError(400, 'Two tools share a name');

  const name = filename.replace(/\.m?ts$/, '');
  const [row] = await db
    .insert(customToolPackage)
    .values({ name, source, tools, uploadedByUserId: userId })
    .onConflictDoUpdate({
      target: customToolPackage.name,
      set: { source, tools, uploadedByUserId: userId, updatedAt: new Date() },
    })
    .returning();
  return view(row!);
}

export async function deletePackage(id: number): Promise<void> {
  await getPackage(id);
  await db.transaction(async (tx) => {
    await tx.delete(agentTool).where(like(agentTool.toolKey, `${CUSTOM_SOURCE}:${id}:%`));
    await tx.delete(customToolPackage).where(eq(customToolPackage.id, id));
  });
}

// Sets the teams that may use the file. A team taken out loses the tools it made from it.
export async function setGrants(id: number, teamIds: number[]) {
  const row = await getPackage(id);
  const wanted = [...new Set(teamIds)];
  const found = wanted.length
    ? await db.select({ id: team.id }).from(team).where(inArray(team.id, wanted))
    : [];
  if (found.length !== wanted.length) throw new HttpError(400, 'A team does not exist');
  await db.transaction(async (tx) => {
    const current = await tx
      .select({ teamId: customToolGrant.teamId })
      .from(customToolGrant)
      .where(eq(customToolGrant.packageId, id));
    const removed = current.map((one) => one.teamId).filter((one) => !wanted.includes(one));
    if (removed.length > 0) {
      await tx
        .delete(agentTool)
        .where(
          and(
            inArray(agentTool.teamId, removed),
            like(agentTool.toolKey, `${CUSTOM_SOURCE}:${id}:%`),
          ),
        );
      await tx
        .delete(customToolGrant)
        .where(and(eq(customToolGrant.packageId, id), inArray(customToolGrant.teamId, removed)));
    }
    const added = wanted.filter((one) => !current.some((had) => had.teamId === one));
    if (added.length > 0) {
      await tx.insert(customToolGrant).values(added.map((teamId) => ({ packageId: id, teamId })));
    }
  });
  return view(row);
}

// The packages a team is granted.
export async function grantedPackages(teamId: number, ids?: number[]): Promise<Package[]> {
  const rows = await db
    .select({ pkg: customToolPackage })
    .from(customToolGrant)
    .innerJoin(customToolPackage, eq(customToolPackage.id, customToolGrant.packageId))
    .where(
      and(eq(customToolGrant.teamId, teamId), ids ? inArray(customToolPackage.id, ids) : undefined),
    );
  return rows.map((row) => row.pkg);
}

// What a team may enable: each tool of the files it is granted, with the configured tool it
// already made from it.
export async function availableTools(teamId: number) {
  const [packages, enabled] = await Promise.all([
    grantedPackages(teamId),
    db
      .select({ id: agentTool.id, toolKey: agentTool.toolKey })
      .from(agentTool)
      .where(and(eq(agentTool.teamId, teamId), like(agentTool.toolKey, `${CUSTOM_SOURCE}:%`))),
  ]);
  return packages.flatMap((pkg) =>
    toolsOf(pkg).map((tool) => ({
      packageId: pkg.id,
      packageName: pkg.name,
      tool: summary(tool),
      agentToolId: enabled.find((one) => one.toolKey === toolKeyOf(pkg.id, tool.name))?.id ?? null,
    })),
  );
}

export async function enableTool(teamId: number, packageId: number, tool: string) {
  const [pkg] = await grantedPackages(teamId, [packageId]);
  if (!pkg || !toolsOf(pkg).some((one) => one.name === tool)) {
    throw new HttpError(404, 'This team has no such custom tool');
  }
  const toolKey = toolKeyOf(packageId, tool);
  const sameName = await db
    .select({ toolKey: agentTool.toolKey })
    .from(agentTool)
    .where(
      and(eq(agentTool.teamId, teamId), like(agentTool.toolKey, `${CUSTOM_SOURCE}:%:${tool}`)),
    );
  if (sameName.some((one) => one.toolKey !== toolKey)) {
    throw new HttpError(409, 'The team already has a custom tool with this name');
  }
  const [made] = await db
    .insert(agentTool)
    .values({ teamId, toolKey })
    .onConflictDoNothing()
    .returning({ id: agentTool.id });
  if (made) return made.id;
  const [existing] = await db
    .select({ id: agentTool.id })
    .from(agentTool)
    .where(and(eq(agentTool.teamId, teamId), eq(agentTool.toolKey, toolKey)));
  return existing!.id;
}
