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

const SERVER = 'agent';
// The most model turns one run may take inside Claude Code.
const MAX_TURNS = 25;
const AI_SDK_SCHEMA = Symbol.for('vercel.ai.schema');

// A JSON schema as the zod object the bridge needs. One that cannot be read leaves the tool
// taking any arguments.
export function jsonObjectSchema(json: unknown): z.ZodObject {
  try {
    const built = z.fromJSONSchema(json as Parameters<typeof z.fromJSONSchema>[0]);
    if (built instanceof z.ZodObject) return built;
  } catch {
    // Falls through to any arguments.
  }
  return z.object({}).passthrough();
}

// The schema of a tool as a zod object: a route tool carries JSON schema, a configured tool a
// zod schema.
function objectSchema(schema: unknown): z.ZodObject {
  const wrapped = (schema as Record<symbol, unknown> | undefined)?.[AI_SDK_SCHEMA];
  if (wrapped) return jsonObjectSchema((schema as { jsonSchema: unknown }).jsonSchema);
  try {
    return jsonObjectSchema(
      z.toJSONSchema(schema as z.ZodType, { io: 'input', unrepresentable: 'any' }),
    );
  } catch {
    return z.object({}).passthrough();
  }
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

export const CLAUDE_CODE_MODELS = [
  { id: 'sonnet', name: 'Sonnet' },
  { id: 'opus', name: 'Opus' },
  { id: 'haiku', name: 'Haiku' },
];

// Claude Code starts in an empty folder, so there are no project files for it to read.
const WORKDIR = join(tmpdir(), 'itsaplan-claude-code-work');

// Claude Code as a model that has only the given tools. Its own tools are off and so is
// everything it would read from the machine.
export async function claudeCodeModel(
  modelId: string,
  bridge: Record<string, AiSdkLikeTool>,
  maxTurns = MAX_TURNS,
) {
  if (!(await restore())) {
    throw new HttpError(
      400,
      'Claude Code is not connected. An instance owner connects it in God mode.',
    );
  }
  await saveIfChanged();
  await mkdir(WORKDIR, { recursive: true });
  const provider = createClaudeCode({
    defaultSettings: {
      cwd: WORKDIR,
      tools: [],
      mcpServers: { [SERVER]: createAiSdkMcpServer(SERVER, bridge) },
      allowedTools: Object.keys(bridge).map((name) => `mcp__${SERVER}__${name}`),
      permissionPrompts: 'none',
      settingSources: [],
      persistSession: false,
      maxTurns,
      extraArgs: { 'strict-mcp-config': null },
      env: { ...childEnv(CONFIG_DIR), ENABLE_CLAUDEAI_MCP_SERVERS: 'false' },
      onSdkMessage: (message: { type?: string }) => {
        if (message.type === 'result') void saveIfChanged().catch(() => undefined);
      },
    },
  });
  return provider(modelId);
}

// Claude Code as the model of an internal agent: it gets the agent's tools and nothing else.
export const claudeCodeProvider: ModelProvider = {
  key: 'claude-code',
  label: 'Claude Code',
  description:
    "Runs the agent on this instance's Claude Code sign-in. An instance owner connects it in God mode.",
  models: CLAUDE_CODE_MODELS,
  build: ({ modelId, tools }) => claudeCodeModel(modelId, bridged(tools)),
};
