import { Elysia } from 'elysia';
import { requireGod } from '#shared/access';
import { authContext } from '#shared/auth-context';
import { noContent } from '#shared/http';
import { errors } from '#shared/responses';
import { requireBrowser } from '../browser-only';
import { BROWSER_ONLY } from './browser-message';
import { addDomain, listDomains, setupDomainRecord } from './domains';
import { createMailbox, listMailboxes } from './mailboxes';
import { addAlias, readSettings, removeAlias, updateMailbox, updatePreferences } from './settings';
import {
  AliasCreatedResponse,
  aliasBody,
  aliasParams,
  DomainCreatedResponse,
  DomainListResponse,
  domainBody,
  domainParams,
  domainSetupBody,
  mailboxBody,
  MailboxCreatedResponse,
  mailboxCreateBody,
  MailboxListResponse,
  OkResponse,
  preferencesBody,
  SettingsResponse,
} from './settings-model';

const refusals = errors(400, 401, 403, 404, 409, 502);

// The mailbox's own settings and its domains, for the instance owner like the rest of mail.
export const mailSettingsRoutes = new Elysia({
  name: 'pro-mail-settings',
  detail: { tags: ['Mail'] },
})
  .use(authContext)

  .get(
    '/mail/settings',
    ({ user, request }) => {
      requireBrowser(request, BROWSER_ONLY);
      return readSettings(requireGod(user).id);
    },
    {
      response: { 200: SettingsResponse, ...refusals },
      detail: { summary: 'Read your mail settings' },
    },
  )

  .patch(
    '/mail/settings/mailbox',
    async ({ user, request, body }) => {
      requireBrowser(request, BROWSER_ONLY);
      await updateMailbox(requireGod(user).id, body);
      return { ok: true };
    },
    {
      body: mailboxBody,
      response: { 200: OkResponse, ...refusals },
      detail: { summary: 'Change your sender name, signature or auto-reply' },
    },
  )

  .patch(
    '/mail/settings/preferences',
    async ({ user, request, body }) => {
      requireBrowser(request, BROWSER_ONLY);
      await updatePreferences(requireGod(user).id, body);
      return { ok: true };
    },
    {
      body: preferencesBody,
      response: { 200: OkResponse, ...refusals },
      detail: { summary: 'Change your mail preferences' },
    },
  )

  .post(
    '/mail/settings/aliases',
    async ({ user, request, body, set }) => {
      requireBrowser(request, BROWSER_ONLY);
      const alias = await addAlias(requireGod(user).id, body);
      set.status = 201;
      return alias;
    },
    {
      body: aliasBody,
      response: { 201: AliasCreatedResponse, ...refusals },
      detail: { summary: 'Add an alias to your mailbox' },
    },
  )

  .delete(
    '/mail/settings/aliases/:aliasId',
    async ({ user, request, params }) => {
      requireBrowser(request, BROWSER_ONLY);
      await removeAlias(requireGod(user).id, params.aliasId);
      return noContent();
    },
    {
      params: aliasParams,
      response: { ...refusals },
      detail: { summary: 'Remove an alias from your mailbox' },
    },
  )

  .get(
    '/mail/mailboxes',
    ({ user, request }) => {
      requireBrowser(request, BROWSER_ONLY);
      return listMailboxes(requireGod(user).id);
    },
    {
      response: { 200: MailboxListResponse, ...refusals },
      detail: { summary: 'List your mailboxes' },
    },
  )

  .post(
    '/mail/mailboxes',
    async ({ user, request, body, set }) => {
      requireBrowser(request, BROWSER_ONLY);
      const created = await createMailbox(requireGod(user).id, body);
      set.status = 201;
      return created;
    },
    {
      body: mailboxCreateBody,
      response: { 201: MailboxCreatedResponse, ...refusals },
      detail: { summary: 'Make a new mailbox' },
    },
  )

  .get(
    '/mail/domains',
    ({ user, request }) => {
      requireBrowser(request, BROWSER_ONLY);
      return listDomains(requireGod(user).id);
    },
    {
      response: { 200: DomainListResponse, ...refusals },
      detail: { summary: 'List your mail domains and what their DNS records say' },
    },
  )

  .post(
    '/mail/domains',
    async ({ user, request, body, set }) => {
      requireBrowser(request, BROWSER_ONLY);
      const domain = await addDomain(requireGod(user).id, body.hostname);
      set.status = 201;
      return domain;
    },
    {
      body: domainBody,
      response: { 201: DomainCreatedResponse, ...refusals },
      detail: { summary: 'Add a mail domain' },
    },
  )

  .post(
    '/mail/domains/:domainId/setup',
    ({ user, request, params, body }) => {
      requireBrowser(request, BROWSER_ONLY);
      return setupDomainRecord(requireGod(user).id, params.domainId, body);
    },
    {
      params: domainParams,
      body: domainSetupBody,
      response: { 200: OkResponse, ...refusals },
      detail: { summary: 'Create a missing DNS record for a domain' },
    },
  );
