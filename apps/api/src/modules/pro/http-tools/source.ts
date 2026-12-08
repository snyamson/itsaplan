import { and, eq, ilike, inArray, or } from 'drizzle-orm';
import { z } from 'zod';
import { db, agentTool } from '@repo/db';
import { httpTool } from '@repo/db/schema/pro';
import { pinnedFetch, UrlNotAllowedError } from '@repo/net';
import type { ToolConfig } from '@repo/agent-tools';
import type { SourceTool, ToolSource } from '#modules/agents/tools/extension';
import { buildRequest, type HttpParam, type HttpRequestShape, type Method } from './request';

export const HTTP_SOURCE = 'http';

const TIMEOUT_MS = 30_000;
const MAX_BYTES = 100_000;

function inputSchema(params: HttpParam[]): z.ZodType {
  const types = { string: z.string(), number: z.number(), boolean: z.boolean() };
  return z.object(
    Object.fromEntries(
      params.map((param) => {
        const type = types[param.type].describe(param.description ?? '');
        return [param.name, param.required ? type : type.optional()];
      }),
    ),
  );
}

async function send(
  connection: ToolConfig,
  shape: HttpRequestShape,
  input: Record<string, unknown>,
) {
  const { url, ...init } = buildRequest(connection, shape, input);
  let response: Response;
  try {
    response = await pinnedFetch(url, {
      ...init,
      // A model chooses what is sent, so no host the operator trusts privately is reachable.
      publicOnly: true,
      timeoutMs: TIMEOUT_MS,
      maxBytes: MAX_BYTES,
      truncateBody: true,
    });
  } catch (err) {
    if (err instanceof UrlNotAllowedError) throw new Error(`Request refused: ${err.message}`);
    throw err;
  }
  let body = await response.text();
  // A service that echoes the request would hand the key to the model.
  const key = connection.apiKey ? String(connection.apiKey) : '';
  if (key) body = body.replaceAll(key, '[redacted]');
  return { status: response.status, body };
}

// The name the model calls the tool by. A title in another script leaves no letters.
function nameOf(title: string, id: number): string {
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 40);
  return `http_${slug || id}`;
}

export const httpToolSource: ToolSource = {
  key: HTTP_SOURCE,
  tools: async (teamId, rows) => {
    const found = await db
      .select({ tool: httpTool })
      .from(httpTool)
      .innerJoin(agentTool, eq(agentTool.id, httpTool.agentToolId))
      .where(
        and(
          eq(agentTool.teamId, teamId),
          inArray(
            httpTool.agentToolId,
            rows.map((row) => row.id),
          ),
        ),
      );
    return new Map(
      found.map(({ tool }): [number, SourceTool] => {
        const shape = {
          method: tool.method as Method,
          path: tool.path,
          params: tool.params as HttpParam[],
        };
        return [
          tool.agentToolId,
          {
            name: nameOf(tool.title, tool.agentToolId),
            label: tool.title,
            description: tool.description,
            supported: true,
            inputSchema: inputSchema(shape.params),
            execute: (input, call) => send(call.credential, shape, input),
          },
        ];
      }),
    );
  },
  search: async (teamId, text) => {
    const like = `%${text.replace(/[\\%_]/g, '\\$&')}%`;
    const rows = await db
      .select({ toolKey: agentTool.toolKey })
      .from(httpTool)
      .innerJoin(agentTool, eq(agentTool.id, httpTool.agentToolId))
      .where(
        and(
          eq(agentTool.teamId, teamId),
          or(ilike(httpTool.title, like), ilike(httpTool.description, like)),
        ),
      );
    return rows.map((row) => row.toolKey);
  },
};
