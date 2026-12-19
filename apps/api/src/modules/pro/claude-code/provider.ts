import { mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { z } from 'zod';
import {
  createAiSdkMcpServer,
  createClaudeCode,
  type AiSdkLikeTool,
} from 'ai-sdk-provider-claude-code';
import type { ModelProvider, RunTools } from '#modules/agents/core/model-provider';
import { HttpError } from '#shared/lib';
import { childEnv } from './binary';
import { CONFIG_DIR, restore, saveIfChanged } from './store';

export const CLAUDE_CODE = 'claude-code';
const SERVER = 'agent';
// The most model turns one run may take inside Claude Code.
const MAX_TURNS = 25;
const AI_SDK_SCHEMA = Symbol.for('vercel.ai.schema');

// The schema of a tool as a zod object, which the bridge needs: a route tool carries JSON
// schema, a configured tool a zod schema.
function objectSchema(schema: unknown): z.ZodObject {
  try {
    const wrapped = (schema as Record<symbol, unknown> | undefined)?.[AI_SDK_SCHEMA];
    const json = wrapped
      ? (schema as { jsonSchema: unknown }).jsonSchema
      : z.toJSONSchema(schema as z.ZodType, { io: 'input', unrepresentable: 'any' });
    const built = z.fromJSONSchema(json as Parameters<typeof z.fromJSONSchema>[0]);
    if (built instanceof z.ZodObject) return built;
  } catch {
    // A schema that cannot be read leaves the tool taking any arguments.
  }
  return z.object({}).passthrough();
}

// The tools of the run, as the in-process MCP server Claude Code calls them through. They are
// the tools the runtime built for the agent, so what the agent may do is decided where it is
// for any other model: its enabled tools, and its own key's role in each project.
function bridged(tools: RunTools): Record<string, AiSdkLikeTool> {
  const out: Record<string, AiSdkLikeTool> = {};
  for (const [name, tool] of Object.entries(tools)) {
    const run = tool.execute;
    if (!run) continue;
    out[name] = {
      description: tool.description ?? name,
      inputSchema: objectSchema(tool.inputSchema),
      execute: (input: never) => run(input, {} as never),
    };
  }
  return out;
}

let workdir: Promise<string> | null = null;
const emptyWorkdir = () =>
  (workdir ??= (async () => {
    const dir = join(tmpdir(), 'itsaplan-claude-code-work');
    await mkdir(dir, { recursive: true });
    return dir;
  })());

// Claude Code as the model of an internal agent. Its own tools are off and so is everything it
// would read from the machine: it gets the agent's tools and nothing else.
export const claudeCodeProvider: ModelProvider = {
  key: CLAUDE_CODE,
  label: 'Claude Code',
  description:
    "Runs the agent on this instance's Claude Code sign-in. An instance owner connects it in God mode.",
  models: [
    { id: 'sonnet', name: 'Sonnet' },
    { id: 'opus', name: 'Opus' },
    { id: 'haiku', name: 'Haiku' },
  ],
  async build({ modelId, tools }) {
    if (!(await restore())) {
      throw new HttpError(
        400,
        'Claude Code is not connected. An instance owner connects it in God mode.',
      );
    }
    await saveIfChanged();
    const bridge = bridged(tools);
    const provider = createClaudeCode({
      defaultSettings: {
        cwd: await emptyWorkdir(),
        tools: [],
        mcpServers: { [SERVER]: createAiSdkMcpServer(SERVER, bridge) },
        allowedTools: Object.keys(bridge).map((name) => `mcp__${SERVER}__${name}`),
        permissionPrompts: 'none',
        settingSources: [],
        persistSession: false,
        maxTurns: MAX_TURNS,
        extraArgs: { 'strict-mcp-config': null },
        env: { ...childEnv(CONFIG_DIR), ENABLE_CLAUDEAI_MCP_SERVERS: 'false' },
        onSdkMessage: (message: { type?: string }) => {
          if (message.type === 'result') void saveIfChanged().catch(() => undefined);
        },
      },
    });
    return provider(modelId);
  },
};
