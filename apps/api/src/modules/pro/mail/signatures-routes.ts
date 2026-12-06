import { Elysia } from 'elysia';
import { requireGod } from '#shared/access';
import { authContext } from '#shared/auth-context';
import { noContent } from '#shared/http';
import { errors } from '#shared/responses';
import { requireBrowser } from '../browser-only';
import { BROWSER_ONLY } from './browser-message';
import { OkResponse } from './settings-model';
import {
  createSignature,
  deleteSignature,
  listSignatures,
  setSignatureDefaults,
  updateSignature,
} from './signatures';
import {
  SignatureCreatedResponse,
  signatureBody,
  signatureDefaultsBody,
  SignatureListResponse,
  signatureParams,
  signaturePatch,
} from './signatures-model';

const refusals = errors(400, 401, 403, 404, 502);

// The owner's signatures, and which one goes into new mail and which into replies.
export const mailSignatureRoutes = new Elysia({
  name: 'pro-mail-signatures',
  detail: { tags: ['Mail'] },
})
  .use(authContext)

  .get(
    '/mail/signatures',
    ({ user, request }) => {
      requireBrowser(request, BROWSER_ONLY);
      return listSignatures(requireGod(user).id);
    },
    {
      response: { 200: SignatureListResponse, ...refusals },
      detail: { summary: 'List your mail signatures' },
    },
  )

  .post(
    '/mail/signatures',
    async ({ user, request, body, set }) => {
      requireBrowser(request, BROWSER_ONLY);
      const created = await createSignature(requireGod(user).id, body);
      set.status = 201;
      return created;
    },
    {
      body: signatureBody,
      response: { 201: SignatureCreatedResponse, ...refusals },
      detail: { summary: 'Add a mail signature' },
    },
  )

  .patch(
    '/mail/signatures/:signatureId',
    async ({ user, request, params, body }) => {
      requireBrowser(request, BROWSER_ONLY);
      await updateSignature(requireGod(user).id, params.signatureId, body);
      return { ok: true };
    },
    {
      params: signatureParams,
      body: signaturePatch,
      response: { 200: OkResponse, ...refusals },
      detail: { summary: 'Change a mail signature' },
    },
  )

  .delete(
    '/mail/signatures/:signatureId',
    async ({ user, request, params }) => {
      requireBrowser(request, BROWSER_ONLY);
      await deleteSignature(requireGod(user).id, params.signatureId);
      return noContent();
    },
    {
      params: signatureParams,
      response: { ...refusals },
      detail: { summary: 'Remove a mail signature' },
    },
  )

  .patch(
    '/mail/signature-defaults',
    async ({ user, request, body }) => {
      requireBrowser(request, BROWSER_ONLY);
      await setSignatureDefaults(requireGod(user).id, body);
      return { ok: true };
    },
    {
      body: signatureDefaultsBody,
      response: { 200: OkResponse, ...refusals },
      detail: { summary: 'Choose the signature for new mail and for replies' },
    },
  );
