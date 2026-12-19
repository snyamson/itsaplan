import { Elysia } from 'elysia';
import { HttpError } from '#shared/lib';
import { readLimited } from '../read-limited';
import { complete, tryStart } from './completions';
import { verifyEndpointToken } from './endpoint-token';
import {
  ChatRequest,
  completionBody,
  endEvents,
  errorResponse,
  eventOf,
  newCompletionId,
  type ToolCall,
  type Usage,
} from './openai';
import { CLAUDE_CODE_MODELS } from './provider';

const BODY_LIMIT = 4 * 1024 * 1024;

async function refused(request: Request): Promise<Response | null> {
  const token = /^Bearer\s+(.+)$/i.exec(request.headers.get('authorization') ?? '')?.[1];
  if (token && (await verifyEndpointToken(token.trim()))) return null;
  return errorResponse(401, 'The API key is not valid.', 'invalid_api_key');
}

function failure(error: unknown): Response {
  if (error instanceof HttpError) {
    return errorResponse(error.status === 400 ? 503 : error.status, error.message, 'claude_code');
  }
  return errorResponse(502, 'Claude Code could not answer.', 'claude_code');
}

async function collect(body: ChatRequest, signal: AbortSignal): Promise<Response> {
  let text = '';
  let calls: ToolCall[] = [];
  let usage: Usage = { prompt: 0, completion: 0 };
  for await (const step of complete(body, signal)) {
    if (step.kind === 'text') text += step.text;
    else ({ calls, usage } = step);
  }
  return Response.json(completionBody(newCompletionId(), body.model, text, calls, usage));
}

function stream(body: ChatRequest, signal: AbortSignal, done: () => void): Response {
  const id = newCompletionId();
  const encoder = new TextEncoder();
  const aborted = new AbortController();
  const events = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (text: string) => controller.enqueue(encoder.encode(text));
      try {
        send(eventOf(id, body.model, { role: 'assistant', content: '' }));
        for await (const step of complete(body, AbortSignal.any([signal, aborted.signal]))) {
          if (step.kind === 'text') {
            if (step.text) send(eventOf(id, body.model, { content: step.text }));
          } else {
            send(
              endEvents(
                id,
                body.model,
                step.calls,
                step.usage,
                !!body.stream_options?.include_usage,
              ),
            );
          }
        }
      } catch (error) {
        if (!signal.aborted) {
          send(`data: ${JSON.stringify(await failure(error).json())}\n\n`);
        }
      } finally {
        done();
        controller.close();
      }
    },
    cancel() {
      aborted.abort();
    },
  });
  return new Response(events, {
    headers: { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache' },
  });
}

// An OpenAI-style API on the instance's Claude Code sign-in, for apps of its owner: they call
// it with the endpoint token God mode makes, which opens nothing else. It takes no session, so
// it is mounted beside the planner, not under it.
export const claudeCodeEndpointRoutes = new Elysia({
  name: 'pro-claude-code-endpoint',
  detail: { hide: true },
})
  .get('/v1/models', async ({ request }) => {
    const denied = await refused(request);
    if (denied) return denied;
    return Response.json({
      object: 'list',
      data: CLAUDE_CODE_MODELS.map((model) => ({
        id: model.id,
        name: model.name,
        object: 'model',
        created: 0,
        owned_by: 'claude-code',
      })),
    });
  })

  .post(
    '/v1/chat/completions',
    async ({ request }) => {
      const denied = await refused(request);
      if (denied) return denied;

      let body: ChatRequest;
      try {
        const text = Buffer.from(await readLimited(request, BODY_LIMIT)).toString('utf8');
        body = ChatRequest.parse(JSON.parse(text));
      } catch (error) {
        if (error instanceof HttpError) return failure(error);
        return errorResponse(400, 'The request is not a valid chat completion.', 'bad_request');
      }

      const release = tryStart();
      if (!release) {
        const busy = errorResponse(429, 'Claude Code is busy. Try again shortly.', 'busy');
        busy.headers.set('Retry-After', '5');
        return busy;
      }
      if (body.stream) return stream(body, request.signal, release);
      try {
        return await collect(body, request.signal);
      } catch (error) {
        return failure(error);
      } finally {
        release();
      }
    },
    { parse: 'none' },
  );
