import { and, eq } from 'drizzle-orm';
import { db, agentTool } from '@repo/db';
import { httpTool } from '@repo/db/schema/pro';
import { HttpError } from '#shared/lib';
import { getCredentialById } from '#modules/agents/integrations/service';
import { HTTP_SERVICE } from './connection';
import { checkShape, type HttpParam, type Method } from './request';
import { HTTP_SOURCE } from './source';

export interface HttpToolInput {
  credentialId: number;
  title: string;
  description: string;
  method: Method;
  path: string;
  params: HttpParam[];
}

async function assertConnection(credentialId: number, teamId: number): Promise<void> {
  const credential = await getCredentialById(credentialId, teamId);
  if (credential?.integrationKey !== HTTP_SERVICE.key) {
    throw new HttpError(400, 'Choose an HTTP API credential of this team');
  }
}

function definitionOf({ credentialId: _, ...input }: HttpToolInput) {
  return { ...input, title: input.title.trim(), description: input.description.trim() };
}

export async function getHttpTool(id: number, teamId: number) {
  const [row] = await db
    .select({ tool: httpTool, credentialId: agentTool.credentialId })
    .from(httpTool)
    .innerJoin(agentTool, eq(agentTool.id, httpTool.agentToolId))
    .where(and(eq(httpTool.agentToolId, id), eq(agentTool.teamId, teamId)));
  if (!row) throw new HttpError(404, 'HTTP tool not found');
  const { agentToolId, title, description, method, path, params } = row.tool;
  return {
    id: agentToolId,
    credentialId: row.credentialId!,
    title,
    description,
    method: method as Method,
    path,
    params: params as HttpParam[],
  };
}

export async function createHttpTool(teamId: number, input: HttpToolInput) {
  checkShape(input);
  await assertConnection(input.credentialId, teamId);
  const id = await db.transaction(async (tx) => {
    const [row] = await tx
      .insert(agentTool)
      .values({
        teamId,
        toolKey: `${HTTP_SOURCE}:${crypto.randomUUID()}`,
        credentialId: input.credentialId,
      })
      .returning({ id: agentTool.id });
    await tx.insert(httpTool).values({ agentToolId: row.id, ...definitionOf(input) });
    return row.id;
  });
  return getHttpTool(id, teamId);
}

export async function updateHttpTool(id: number, teamId: number, input: HttpToolInput) {
  await getHttpTool(id, teamId);
  checkShape(input);
  await assertConnection(input.credentialId, teamId);
  await db.transaction(async (tx) => {
    await tx
      .update(agentTool)
      .set({ credentialId: input.credentialId })
      .where(eq(agentTool.id, id));
    await tx.update(httpTool).set(definitionOf(input)).where(eq(httpTool.agentToolId, id));
  });
  return getHttpTool(id, teamId);
}
