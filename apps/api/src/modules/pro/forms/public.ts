import { Elysia, t } from 'elysia';
import { getObject } from '@repo/storage';
import { attachmentResponseHeaders } from '#modules/attachments/storage';
import { HttpError } from '#shared/lib';
import { errors } from '#shared/responses';
import { readLimited } from '../read-limited';
import { MAX_FILE_BYTES, MAX_FILES } from './fields';
import {
  PublicFormResponse,
  PublicPortalResponse,
  replyBody,
  SubmittedResponse,
  ThreadResponse,
} from './model';
import { publicForm } from './open';
import { openPortal, publicPortal, type Logo } from './portal';
import { submitRequest } from './submit';
import { answerThread, readThread } from './thread';
import { countVisit, visitorAddress } from './visitor';

const SUBMIT_BYTES = MAX_FILES * MAX_FILE_BYTES + 100 * 1024;

const slug = t.Object({ slug: t.String({ maxLength: 40 }) });
const token = t.Object({ token: t.String({ maxLength: 100 }) });
const address = t.Object({ address: t.String({ maxLength: 40 }) });

async function readForm(request: Request): Promise<FormData> {
  const type = request.headers.get('content-type') ?? '';
  if (!type.startsWith('multipart/form-data'))
    throw new HttpError(400, 'Send the form as multipart/form-data');
  const bytes = await readLimited(request, SUBMIT_BYTES);
  return new Response(bytes, { headers: { 'content-type': type } }).formData().catch(() => {
    throw new HttpError(400, 'The form is not readable');
  });
}

// What people without an account reach: a form, the private link of what they sent, and a
// workspace's portal. Each answers 404 unless the workspace has public forms on.
export const formPublicRoutes = new Elysia({
  name: 'pro-public-forms',
  detail: { tags: ['Forms'] },
})
  .get('/public/forms/:slug', ({ params }) => publicForm(params.slug), {
    params: slug,
    response: { 200: PublicFormResponse, ...errors(404) },
    detail: { summary: 'Read a public form' },
  })

  .post(
    '/public/forms/:slug',
    async ({ params, request, set }) => {
      countVisit(`submit:${visitorAddress(request.headers)}`, 5);
      const data = await readForm(request);
      set.status = 202;
      return {
        token: await submitRequest(params.slug, data, request.headers.get('accept-language')),
      };
    },
    {
      parse: 'none',
      params: slug,
      response: { 202: SubmittedResponse, ...errors(400, 404, 413, 429) },
      detail: { summary: 'Send a request through a public form' },
    },
  )

  .get(
    '/public/requests/:token',
    ({ params, set }) => {
      set.headers['cache-control'] = 'no-store';
      return readThread(params.token);
    },
    {
      params: token,
      response: { 200: ThreadResponse, ...errors(404) },
      detail: { summary: 'Read a request through its private link' },
    },
  )

  .post(
    '/public/requests/:token/messages',
    async ({ params, body, request, set }) => {
      countVisit(`message:${visitorAddress(request.headers)}`, 10);
      await answerThread(params.token, body.body);
      set.status = 201;
      return readThread(params.token);
    },
    {
      params: token,
      body: replyBody,
      response: { 201: ThreadResponse, ...errors(400, 404, 409, 429) },
      detail: { summary: 'Write on a request through its private link' },
    },
  )

  .get('/public/portals/:address', ({ params }) => publicPortal(params.address), {
    params: address,
    response: { 200: PublicPortalResponse, ...errors(404) },
    detail: { summary: 'Read the forms of a portal' },
  })

  .get(
    '/public/portals/:address/logo/:theme',
    async ({ params }) => {
      const { portal } = await openPortal(params.address);
      const own = params.theme === 'dark' ? portal.logoDark : portal.logoLight;
      // One logo serves both themes.
      const logo = (own ?? portal.logoLight ?? portal.logoDark) as Logo | null;
      if (!logo) throw new HttpError(404, 'Not found');
      const object = await getObject(logo.key).catch(() => {
        throw new HttpError(404, 'Not found');
      });
      return new Response(object.body, {
        headers: attachmentResponseHeaders({
          contentType: logo.contentType,
          filename: 'logo',
          etag: `"${logo.key.split('/').at(-1)}"`,
          download: false,
        }),
      });
    },
    {
      params: t.Object({ ...address.properties, theme: t.String({ maxLength: 5 }) }),
      detail: { summary: "Read a portal's logo" },
    },
  );
