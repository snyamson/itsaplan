import { Elysia } from 'elysia';
import { requireGod } from '#shared/access';
import { authContext } from '#shared/auth-context';
import { noContent } from '#shared/http';
import { errors } from '#shared/responses';
import { requireBrowser } from '../browser-only';
import { BROWSER_ONLY } from './browser-message';
import {
  FollowUpListResponse,
  followUpBody,
  followUpParams,
  SnoozeResponse,
  SnoozedListResponse,
  snoozeBody,
  TemplateCreatedResponse,
  TemplateListResponse,
  templateBody,
  templateParams,
  unsnoozeBody,
} from './extras-model';
import { listFollowUps, updateFollowUp } from './followups';
import { listSnoozed, snoozeMessages, unsnoozeMessages } from './snooze';
import { createTemplate, deleteTemplate, listTemplates } from './templates';
import { OkResponse } from './settings-model';

const refusals = errors(400, 401, 403, 404, 409, 502);

// Snoozed mail, reminders for unanswered mail and saved replies, for the instance owner.
export const mailExtraRoutes = new Elysia({ name: 'pro-mail-extras', detail: { tags: ['Mail'] } })
  .use(authContext)

  .post(
    '/mail/snooze',
    ({ user, request, body }) => {
      requireBrowser(request, BROWSER_ONLY);
      return snoozeMessages(requireGod(user).id, body.ids, body.until);
    },
    {
      body: snoozeBody,
      response: { 200: SnoozeResponse, ...refusals },
      detail: { summary: 'Hide mail from the inbox until a time' },
    },
  )

  .post(
    '/mail/unsnooze',
    ({ user, request, body }) => {
      requireBrowser(request, BROWSER_ONLY);
      return unsnoozeMessages(requireGod(user).id, body.ids);
    },
    {
      body: unsnoozeBody,
      response: { 200: SnoozeResponse, ...refusals },
      detail: { summary: 'Bring snoozed mail back to the inbox' },
    },
  )

  .get(
    '/mail/snoozed',
    ({ user, request }) => {
      requireBrowser(request, BROWSER_ONLY);
      return listSnoozed(requireGod(user).id);
    },
    {
      response: { 200: SnoozedListResponse, ...refusals },
      detail: { summary: 'List snoozed mail' },
    },
  )

  .get(
    '/mail/follow-ups',
    ({ user, request }) => {
      requireBrowser(request, BROWSER_ONLY);
      return listFollowUps(requireGod(user).id);
    },
    {
      response: { 200: FollowUpListResponse, ...refusals },
      detail: { summary: 'List sent mail still waiting for a reply' },
    },
  )

  .post(
    '/mail/follow-ups/:followUpId',
    ({ user, request, params, body }) => {
      requireBrowser(request, BROWSER_ONLY);
      return updateFollowUp(requireGod(user).id, params.followUpId, body);
    },
    {
      params: followUpParams,
      body: followUpBody,
      response: { 200: OkResponse, ...refusals },
      detail: { summary: 'Dismiss a reminder or ask again later' },
    },
  )

  .get(
    '/mail/templates',
    ({ user, request }) => {
      requireBrowser(request, BROWSER_ONLY);
      return listTemplates(requireGod(user).id);
    },
    {
      response: { 200: TemplateListResponse, ...refusals },
      detail: { summary: 'List your saved replies' },
    },
  )

  .post(
    '/mail/templates',
    async ({ user, request, body, set }) => {
      requireBrowser(request, BROWSER_ONLY);
      const template = await createTemplate(requireGod(user).id, body);
      set.status = 201;
      return template;
    },
    {
      body: templateBody,
      response: { 201: TemplateCreatedResponse, ...refusals },
      detail: { summary: 'Save a reply' },
    },
  )

  .delete(
    '/mail/templates/:templateId',
    async ({ user, request, params }) => {
      requireBrowser(request, BROWSER_ONLY);
      await deleteTemplate(requireGod(user).id, params.templateId);
      return noContent();
    },
    {
      params: templateParams,
      response: { ...refusals },
      detail: { summary: 'Remove a saved reply' },
    },
  );
