import { Elysia } from 'elysia';
import { requireGod } from '#shared/access';
import { authContext } from '#shared/auth-context';
import { noContent } from '#shared/http';
import { errors } from '#shared/responses';
import { requireBrowser } from '../browser-only';
import { BROWSER_ONLY } from './browser-message';
import { createFolder, createRule, deleteRule, listRules, updateRule } from './rules';
import {
  folderBody,
  FolderCreatedResponse,
  ruleBody,
  RuleIdResponse,
  RuleListResponse,
  ruleParams,
} from './rules-model';

const refusals = errors(400, 401, 403, 404, 409, 502);

export const mailRuleRoutes = new Elysia({ name: 'pro-mail-rules', detail: { tags: ['Mail'] } })
  .use(authContext)

  .get(
    '/mail/rules',
    ({ user, request }) => {
      requireBrowser(request, BROWSER_ONLY);
      return listRules(requireGod(user).id);
    },
    {
      response: { 200: RuleListResponse, ...refusals },
      detail: { summary: 'List your mail rules' },
    },
  )

  .post(
    '/mail/rules',
    async ({ user, request, body, set }) => {
      requireBrowser(request, BROWSER_ONLY);
      const rule = await createRule(requireGod(user).id, body);
      set.status = 201;
      return rule;
    },
    {
      body: ruleBody,
      response: { 201: RuleIdResponse, ...refusals },
      detail: { summary: 'Add a mail rule' },
    },
  )

  .patch(
    '/mail/rules/:ruleId',
    ({ user, request, params, body }) => {
      requireBrowser(request, BROWSER_ONLY);
      return updateRule(requireGod(user).id, params.ruleId, body);
    },
    {
      params: ruleParams,
      body: ruleBody,
      response: { 200: RuleIdResponse, ...refusals },
      detail: { summary: 'Change a mail rule' },
    },
  )

  .delete(
    '/mail/rules/:ruleId',
    async ({ user, request, params }) => {
      requireBrowser(request, BROWSER_ONLY);
      await deleteRule(requireGod(user).id, params.ruleId);
      return noContent();
    },
    { params: ruleParams, response: { ...refusals }, detail: { summary: 'Remove a mail rule' } },
  )

  .post(
    '/mail/folders',
    async ({ user, request, body, set }) => {
      requireBrowser(request, BROWSER_ONLY);
      const folder = await createFolder(requireGod(user).id, body.name);
      set.status = 201;
      return folder;
    },
    {
      body: folderBody,
      response: { 201: FolderCreatedResponse, ...refusals },
      detail: { summary: 'Add a mail folder' },
    },
  );
