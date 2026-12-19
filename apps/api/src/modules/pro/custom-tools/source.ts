import { and, eq, like } from 'drizzle-orm';
import { z } from 'zod';
import { db, agentTool } from '@repo/db';
import type { SourceTool, ToolSource } from '#modules/agents/tools/extension';
import type { DescribedTool } from './runner';
import { callTool } from './runner';
import { CUSTOM_SOURCE, grantedPackages, parseToolKey } from './service';

// What a call may hand back to the model.
const MAX_RESULT_CHARS = 100_000;

function inputSchema(schema: Record<string, unknown>): z.ZodType {
  try {
    return z.fromJSONSchema(schema as Parameters<typeof z.fromJSONSchema>[0]);
  } catch {
    return z.object({}).passthrough();
  }
}

function bounded(result: unknown): unknown {
  const text = JSON.stringify(result) ?? 'null';
  return text.length > MAX_RESULT_CHARS
    ? { truncated: true, result: text.slice(0, MAX_RESULT_CHARS) }
    : result;
}

// The tools of the files an instance owner uploaded, for the teams they are granted to. A tool
// whose file is gone, or no longer grants the team, is left out.
export const customToolSource: ToolSource = {
  key: CUSTOM_SOURCE,
  tools: async (teamId, rows) => {
    const wanted = rows.flatMap((row) => {
      const parsed = parseToolKey(row.toolKey);
      return parsed ? [{ id: row.id, ...parsed }] : [];
    });
    const packages = await grantedPackages(teamId, [
      ...new Set(wanted.map((one) => one.packageId)),
    ]);
    const found = new Map<number, SourceTool>();
    for (const want of wanted) {
      const pkg = packages.find((one) => one.id === want.packageId);
      const tool = (pkg?.tools as DescribedTool[] | undefined)?.find(
        (one) => one.name === want.tool,
      );
      if (!pkg || !tool) continue;
      found.set(want.id, {
        name: `custom_${tool.name}`,
        label: tool.label,
        description: tool.description,
        supported: true,
        inputSchema: inputSchema(tool.inputSchema),
        execute: async (input) => bounded(await callTool(pkg.source, tool.name, input)),
      });
    }
    return found;
  },
  search: async (teamId, text) => {
    const needle = text.toLowerCase();
    const enabled = await db
      .select({ toolKey: agentTool.toolKey })
      .from(agentTool)
      .where(and(eq(agentTool.teamId, teamId), like(agentTool.toolKey, `${CUSTOM_SOURCE}:%`)));
    const packages = await grantedPackages(teamId);
    return enabled
      .filter(({ toolKey }) => {
        const parsed = parseToolKey(toolKey);
        const tool = (
          packages.find((one) => one.id === parsed?.packageId)?.tools as DescribedTool[] | undefined
        )?.find((one) => one.name === parsed?.tool);
        return tool && [tool.label, tool.description].some((s) => s.toLowerCase().includes(needle));
      })
      .map((row) => row.toolKey);
  },
};
