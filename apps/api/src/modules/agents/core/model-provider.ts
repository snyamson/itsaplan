import type { MastraModelConfig } from '@mastra/core/llm';
import type { createTool } from '@mastra/core/tools';
import type { AiAgentRow } from './service';

export type RunTools = Record<string, ReturnType<typeof createTool>>;

// What an extension builds the model of one run from: the agent, the model id it chose, and
// the tools the run gives it, which a model that runs its own loop has to be handed itself.
export interface ModelProviderRun {
  agent: AiAgentRow;
  modelId: string;
  sessionId: string;
  tools: RunTools;
}

// An AI provider an extension of the api adds beside the registry's. Its credential holds
// no key: the team adds one to say its agents may use it. A self-hosted instance has none.
export interface ModelProvider {
  key: string;
  label: string;
  description: string;
  models: { id: string; name: string }[];
  build(run: ModelProviderRun): Promise<MastraModelConfig> | MastraModelConfig;
}

// The name a person sees for a tool call. A model that runs its own loop reports the tools it was
// handed through an MCP server under `mcp__<server>__<tool>`; the tool is the agent's own.
export const plainToolName = (name: string) => name.replace(/^mcp__agent__/, '');

let providers: ModelProvider[] = [];

export function setModelProviders(next: ModelProvider[] = []): void {
  providers = next;
}

export function modelProviders(): ModelProvider[] {
  return providers;
}

export function modelProviderOf(key: string): ModelProvider | undefined {
  return providers.find((one) => one.key === key);
}
