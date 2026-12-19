import type { AiSdkLikeTool } from 'ai-sdk-provider-claude-code';
import { claudeCodeModel, jsonObjectSchema } from './provider';
import { newCallId, toPrompt, type ChatRequest, type ToolCall, type Usage } from './openai';

// Claude Code runs its own tool loop, but an OpenAI client runs the tools itself. A tool of the
// request is handed to Claude Code with a body that only notes the call and answers at once, so
// the next call of the same turn can follow. When no call has come for a moment the run is
// stopped before the model answers the placeholder, and the calls are returned to the client,
// which sends their results with the next request.
const COLLECT_MS = 400;
const PENDING = 'The caller runs this tool and sends its result in its next message.';
// Model turns of one run: an answer, or a request for tools, takes one.
const MAX_TURNS = 3;
export const MAX_RUNS = 4;

let running = 0;

export function tryStart(): (() => void) | null {
  if (running >= MAX_RUNS) return null;
  running += 1;
  return () => {
    running -= 1;
  };
}

export type Step =
  { kind: 'text'; text: string } | { kind: 'end'; calls: ToolCall[]; usage: Usage };

const count = (value: unknown): number =>
  typeof value === 'number' ? value : ((value as { total?: number } | undefined)?.total ?? 0);

interface Part {
  type: string;
  delta?: string;
  textDelta?: string;
  error?: unknown;
  usage?: { inputTokens?: unknown; outputTokens?: unknown };
}

// A run that is stopped to return tool calls ends without a count, so its size is estimated.
function estimate(body: ChatRequest, text: string, calls: ToolCall[]): Usage {
  const size = (value: unknown) => Math.ceil(JSON.stringify(value).length / 4);
  return { prompt: size(body.messages) + size(body.tools ?? []), completion: size([text, calls]) };
}

export async function* complete(body: ChatRequest, signal: AbortSignal): AsyncGenerator<Step> {
  const calls: ToolCall[] = [];
  const stop = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const bridge: Record<string, AiSdkLikeTool> = {};
  const offered = body.tool_choice === 'none' ? [] : (body.tools ?? []);
  for (const { function: tool } of offered) {
    bridge[tool.name] = {
      description: tool.description ?? tool.name,
      inputSchema: jsonObjectSchema(tool.parameters),
      execute: (input: never) => {
        calls.push({ id: newCallId(), name: tool.name, arguments: JSON.stringify(input ?? {}) });
        clearTimeout(timer);
        timer = setTimeout(() => stop.abort(), COLLECT_MS);
        return Promise.resolve(PENDING);
      },
    };
  }

  const abortSignal = AbortSignal.any([signal, stop.signal]);
  let usage: Usage = { prompt: 0, completion: 0 };
  let text = '';
  try {
    const model = await claudeCodeModel(body.model, bridge, MAX_TURNS);
    const { stream } = await model.doStream({
      prompt: toPrompt(body.messages),
      abortSignal,
    } as never);
    for await (const part of stream as unknown as AsyncIterable<Part>) {
      if (calls.length > 0) continue;
      if (part.type === 'text-delta') {
        const delta = part.delta ?? part.textDelta ?? '';
        text += delta;
        yield { kind: 'text', text: delta };
      } else if (part.type === 'finish') {
        usage = {
          prompt: count(part.usage?.inputTokens),
          completion: count(part.usage?.outputTokens),
        };
      } else if (part.type === 'error' && calls.length === 0) {
        throw part.error instanceof Error ? part.error : new Error('Claude Code failed');
      }
    }
  } catch (error) {
    // Stopping the run to hand the calls over ends it with an abort.
    if (!stop.signal.aborted || calls.length === 0) throw error;
  } finally {
    clearTimeout(timer);
    stop.abort();
  }
  if (usage.completion === 0) usage = estimate(body, text, calls);
  yield { kind: 'end', calls, usage };
}
