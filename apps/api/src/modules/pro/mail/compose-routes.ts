import { Elysia } from 'elysia';
import { requireGod } from '#shared/access';
import { authContext } from '#shared/auth-context';
import { noContent } from '#shared/http';
import { errors } from '#shared/responses';
import { requireBrowser } from '../browser-only';
import { BROWSER_ONLY } from './browser-message';
import {
  draftBody,
  DraftCreatedResponse,
  draftFileBody,
  DraftFileListResponse,
  draftFileParams,
  DraftIdResponse,
  draftParams,
  DraftResponse,
  MailSentResponse,
  ScheduledListResponse,
  scheduledParams,
  sendBody,
} from './compose-model';
import {
  addDraftFile,
  createDraft,
  deleteDraft,
  getDraft,
  removeDraftFile,
  updateDraft,
} from './drafts';
import { actOnScheduled, listScheduled, sendDraft } from './send';

const refusals = errors(400, 401, 403, 404, 409, 413, 502);
const sendRefusals = errors(400, 401, 403, 404, 409, 502, 504);

// Drafts, sending and scheduled mail, for the same one person as the other mail routes.
export const mailComposeRoutes = new Elysia({
  name: 'pro-mail-compose',
  detail: { tags: ['Mail'] },
})
  .use(authContext)

  .post(
    '/mail/drafts',
    async ({ user, request, body, set }) => {
      requireBrowser(request, BROWSER_ONLY);
      const draft = await createDraft(requireGod(user).id, body);
      set.status = 201;
      return draft;
    },
    {
      body: draftBody,
      response: { 201: DraftCreatedResponse, ...refusals },
      detail: { summary: 'Start a draft' },
    },
  )

  .get(
    '/mail/drafts/:draftId',
    ({ user, request, params }) => {
      requireBrowser(request, BROWSER_ONLY);
      return getDraft(requireGod(user).id, params.draftId);
    },
    {
      params: draftParams,
      response: { 200: DraftResponse, ...refusals },
      detail: { summary: 'Open a draft' },
    },
  )

  .patch(
    '/mail/drafts/:draftId',
    ({ user, request, params, body }) => {
      requireBrowser(request, BROWSER_ONLY);
      return updateDraft(requireGod(user).id, params.draftId, body);
    },
    {
      params: draftParams,
      body: draftBody,
      response: { 200: DraftIdResponse, ...refusals },
      detail: { summary: 'Save a draft' },
    },
  )

  .delete(
    '/mail/drafts/:draftId',
    async ({ user, request, params }) => {
      requireBrowser(request, BROWSER_ONLY);
      await deleteDraft(requireGod(user).id, params.draftId);
      return noContent();
    },
    { params: draftParams, response: { ...refusals }, detail: { summary: 'Discard a draft' } },
  )

  .post(
    '/mail/drafts/:draftId/attachments',
    async ({ user, request, params, body, set }) => {
      requireBrowser(request, BROWSER_ONLY);
      const list = await addDraftFile(requireGod(user).id, params.draftId, body.file);
      set.status = 201;
      return list;
    },
    {
      params: draftParams,
      body: draftFileBody,
      response: { 201: DraftFileListResponse, ...refusals },
      detail: { summary: 'Attach a file to a draft' },
    },
  )

  .delete(
    '/mail/drafts/:draftId/attachments/:attachmentId',
    async ({ user, request, params }) => {
      requireBrowser(request, BROWSER_ONLY);
      await removeDraftFile(requireGod(user).id, params.draftId, params.attachmentId);
      return noContent();
    },
    {
      params: draftFileParams,
      response: { ...refusals },
      detail: { summary: 'Remove a file from a draft' },
    },
  )

  .post(
    '/mail/send',
    ({ user, request, body }) => {
      requireBrowser(request, BROWSER_ONLY);
      return sendDraft(requireGod(user).id, body);
    },
    {
      body: sendBody,
      response: { 200: MailSentResponse, ...sendRefusals },
      detail: { summary: 'Send a draft now or later' },
    },
  )

  .get(
    '/mail/scheduled',
    ({ user, request }) => {
      requireBrowser(request, BROWSER_ONLY);
      return listScheduled(requireGod(user).id);
    },
    {
      response: { 200: ScheduledListResponse, ...refusals },
      detail: { summary: 'List mail waiting to be sent' },
    },
  )

  .post(
    '/mail/scheduled/:messageId/cancel',
    async ({ user, request, params }) => {
      requireBrowser(request, BROWSER_ONLY);
      await actOnScheduled(requireGod(user).id, params.messageId, 'cancel-schedule');
      return noContent();
    },
    {
      params: scheduledParams,
      response: { ...sendRefusals },
      detail: { summary: 'Stop a scheduled message and keep it as a draft' },
    },
  )

  .post(
    '/mail/scheduled/:messageId/send-now',
    async ({ user, request, params }) => {
      requireBrowser(request, BROWSER_ONLY);
      await actOnScheduled(requireGod(user).id, params.messageId, 'send-now');
      return noContent();
    },
    {
      params: scheduledParams,
      response: { ...sendRefusals },
      detail: { summary: 'Send a scheduled message at once' },
    },
  );
