import { randomBytes } from 'node:crypto';
import { z } from 'zod';

const Part = z.object({ type: z.string(), text: z.string().optional() }).loose();
const Content = z.union([z.string(), z.array(Part), z.null()]).optional();

const Message = z.object({
  role: z.enum(['system', 'developer', 'user', 'assistant', 'tool']),
  content: Content,
  tool_calls: z
    .array(
      z.object({
        id: z.string(),
        function: z.object({ name: z.string(), arguments: z.string().optional() }),
      }),
    )
    .optional(),
  tool_call_id: z.string().optional(),
});

// The part of an OpenAI chat completion request the endpoint reads. The rest (sampling,
// token limits, response format) has no counterpart in Claude Code and is ignored.
export const ChatRequest = z.object({
  model: z.string().min(1).max(200),
  messages: z.array(Message).min(1),
  tools: z
    .array(
      z.object({
        type: z.literal('function'),
        function: z.object({
          name: z.string().min(1).max(64),
          description: z.string().optional(),
          parameters: z.unknown().optional(),
        }),
      }),
    )
    .optional(),
  tool_choice: z.unknown().optional(),
  stream: z.boolean().optional(),
  stream_options: z.object({ include_usage: z.boolean().optional() }).optional(),
});
export type ChatRequest = z.infer<typeof ChatRequest>;

export interface ToolCall {
  id: string;
  name: string;
  arguments: string;
}

export interface Usage {
  prompt: number;
  completion: number;
}

const textOf = (content: z.infer<typeof Content>): string =>
  typeof content === 'string'
    ? content
    : (content ?? []).map((part) => part.text ?? `[${part.type} omitted]`).join('\n');

function parsed(json: string | undefined): unknown {
  try {
    return json ? JSON.parse(json) : {};
  } catch {
    return {};
  }
}

// The conversation as the model provider's prompt. The client sends the whole history on every
// request, tool calls and their results included, so nothing is kept between requests.
export function toPrompt(messages: ChatRequest['messages']) {
  const names = new Map<string, string>();
  const prompt: Record<string, unknown>[] = [];
  for (const message of messages) {
    const text = textOf(message.content);
    if (message.role === 'system' || message.role === 'developer') {
      prompt.push({ role: 'system', content: text });
    } else if (message.role === 'user') {
      prompt.push({ role: 'user', content: [{ type: 'text', text }] });
    } else if (message.role === 'assistant') {
      const content: Record<string, unknown>[] = text ? [{ type: 'text', text }] : [];
      for (const call of message.tool_calls ?? []) {
        names.set(call.id, call.function.name);
        content.push({
          type: 'tool-call',
          toolCallId: call.id,
          toolName: call.function.name,
          input: parsed(call.function.arguments),
        });
      }
      prompt.push({ role: 'assistant', content });
    } else {
      const id = message.tool_call_id ?? '';
      prompt.push({
        role: 'tool',
        content: [
          {
            type: 'tool-result',
            toolCallId: id,
            toolName: names.get(id) ?? 'tool',
            output: { type: 'text', value: text },
          },
        ],
      });
    }
  }
  return prompt;
}

export const newCallId = () => `call_${randomBytes(12).toString('hex')}`;
export const newCompletionId = () => `chatcmpl-${randomBytes(12).toString('hex')}`;

const toolCallsOf = (calls: ToolCall[], indexed: boolean) =>
  calls.map((call, index) => ({
    ...(indexed ? { index } : {}),
    id: call.id,
    type: 'function' as const,
    function: { name: call.name, arguments: call.arguments },
  }));

const finishOf = (calls: ToolCall[]) => (calls.length > 0 ? 'tool_calls' : 'stop');

const usageOf = (usage: Usage) => ({
  prompt_tokens: usage.prompt,
  completion_tokens: usage.completion,
  total_tokens: usage.prompt + usage.completion,
});

export function completionBody(
  id: string,
  model: string,
  text: string,
  calls: ToolCall[],
  usage: Usage,
) {
  return {
    id,
    object: 'chat.completion',
    created: Math.floor(Date.now() / 1000),
    model,
    choices: [
      {
        index: 0,
        message: {
          role: 'assistant',
          content: text || null,
          ...(calls.length > 0 ? { tool_calls: toolCallsOf(calls, false) } : {}),
        },
        finish_reason: finishOf(calls),
      },
    ],
    usage: usageOf(usage),
  };
}

// One server-sent event of a streamed completion.
export function eventOf(
  id: string,
  model: string,
  delta: Record<string, unknown>,
  finish: string | null = null,
): string {
  const body = {
    id,
    object: 'chat.completion.chunk',
    created: Math.floor(Date.now() / 1000),
    model,
    choices: [{ index: 0, delta, finish_reason: finish }],
  };
  return `data: ${JSON.stringify(body)}\n\n`;
}

// The events that end a stream: the tool calls and finish reason, usage when asked for, [DONE].
export function endEvents(
  id: string,
  model: string,
  calls: ToolCall[],
  usage: Usage,
  withUsage: boolean,
): string {
  let out = '';
  if (calls.length > 0) out += eventOf(id, model, { tool_calls: toolCallsOf(calls, true) });
  out += eventOf(id, model, {}, finishOf(calls));
  if (withUsage) {
    const body = {
      id,
      object: 'chat.completion.chunk',
      created: Math.floor(Date.now() / 1000),
      model,
      choices: [],
      usage: usageOf(usage),
    };
    out += `data: ${JSON.stringify(body)}\n\n`;
  }
  return `${out}data: [DONE]\n\n`;
}

// The body OpenAI clients read an error from.
export function errorResponse(status: number, message: string, code: string): Response {
  const type = status >= 500 ? 'server_error' : 'invalid_request_error';
  return Response.json({ error: { message, type, code } }, { status });
}
