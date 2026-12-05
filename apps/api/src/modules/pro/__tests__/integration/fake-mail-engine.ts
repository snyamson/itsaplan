import { authedApi } from '#tests/helpers/app';
import { signUpTestUser } from '#tests/helpers/auth';

// Stands in for the mail engine, which is a separate service: the same addresses and shapes,
// answered by the test, behind the same bridge secret.
export const SECRET = 'b'.repeat(40);

export interface RestCall {
  method: string;
  path: string;
  query: URLSearchParams;
  user: string | null;
  contentType: string;
  json: Record<string, unknown> | null;
  form: FormData | null;
}

type Args = Record<string, unknown>;
export type JmapHandler = (args: Args) => [string, Args] | Args;
export type RestHandler = (call: RestCall) => Response | undefined | Promise<Response | undefined>;

export const ACCOUNT = 'mbx1';
export const folder = (role: string) => `${ACCOUNT}~${role}`;

const mailboxList = [
  {
    id: ACCOUNT,
    name: 'Me <me@mail.test>',
    parentId: null,
    role: null,
    unreadEmails: 1,
    totalEmails: 9,
  },
  ...['inbox', 'sent', 'drafts', 'archive', 'junk', 'trash'].map((role) => ({
    id: folder(role),
    name: role[0]!.toUpperCase() + role.slice(1),
    parentId: ACCOUNT,
    role,
    unreadEmails: role === 'inbox' ? 1 : 0,
    totalEmails: 1,
  })),
  {
    id: `${ACCOUNT}~f~p1`,
    name: 'Projects',
    parentId: ACCOUNT,
    role: null,
    unreadEmails: 0,
    totalEmails: 2,
  },
];

export function startFakeEngine() {
  const jmapCalls: { name: string; args: Args }[] = [];
  const restCalls: RestCall[] = [];
  let jmap: Record<string, JmapHandler> = {};
  let rest: RestHandler = () => undefined;

  const defaults: Record<string, JmapHandler> = {
    'Mailbox/get': () => ({ list: mailboxList }),
  };

  const server = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      const user = request.headers.get('x-bridge-user');
      if (request.headers.get('authorization') !== `Bridge ${SECRET}`) {
        return Response.json({ error: 'Unauthorized' }, { status: 401 });
      }
      if (url.pathname === '/api/bridge/user') {
        const email = url.searchParams.get('email')!.toLowerCase();
        return email === 'me@mail.test'
          ? Response.json({ id: 'usr_me', email })
          : Response.json({ error: 'Not found' }, { status: 404 });
      }
      if (url.pathname === '/jmap/api') {
        const body = (await request.json()) as { methodCalls: [string, Args, string][] };
        const methodResponses = body.methodCalls.map(([name, args, callId]) => {
          jmapCalls.push({ name, args });
          const handler = jmap[name] ?? defaults[name];
          if (!handler) return ['error', { type: 'unknownMethod' }, callId];
          const answer = handler(args);
          return Array.isArray(answer) ? [answer[0], answer[1], callId] : [name, answer, callId];
        });
        return Response.json({ methodResponses });
      }
      const contentType = request.headers.get('content-type') ?? '';
      const call: RestCall = {
        method: request.method,
        path: url.pathname,
        query: url.searchParams,
        user,
        contentType,
        json: contentType.includes('application/json') ? ((await request.json()) as Args) : null,
        form: contentType.includes('multipart/form-data') ? await request.formData() : null,
      };
      restCalls.push(call);
      return (await rest(call)) ?? Response.json({ error: 'Not found' }, { status: 404 });
    },
  });

  return {
    url: `http://localhost:${server.port}`,
    jmapCalls,
    restCalls,
    onJmap(handlers: Record<string, JmapHandler>) {
      jmap = handlers;
    },
    onRest(handler: RestHandler) {
      rest = handler;
    },
    reset() {
      jmapCalls.length = 0;
      restCalls.length = 0;
      jmap = {};
      rest = () => undefined;
    },
    stop: () => server.stop(true),
  };
}

export type FakeEngine = ReturnType<typeof startFakeEngine>;

const ENV = ['MAIL_ENGINE_URL', 'MAIL_BRIDGE_SECRET', 'MAIL_ENGINE_TIMEOUT_MS'] as const;

// Points the app at the fake; call the answer to put the environment back.
export function useFakeEngine(engine: FakeEngine): () => void {
  const before = Object.fromEntries(ENV.map((name) => [name, process.env[name]]));
  process.env.MAIL_ENGINE_URL = engine.url;
  process.env.MAIL_BRIDGE_SECRET = SECRET;
  return () => {
    for (const name of ENV) {
      if (before[name] === undefined) delete process.env[name];
      else process.env[name] = before[name];
    }
  };
}

// The instance owner with the mailbox linked.
export async function linkedOwner() {
  const user = await signUpTestUser();
  const api = authedApi(user.cookie);
  await api.mail.link.post({ email: 'me@mail.test' });
  return { user, api };
}
