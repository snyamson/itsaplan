import { Elysia } from 'elysia';
import { requireGod } from '#shared/access';
import { authContext } from '#shared/auth-context';
import { noContent } from '#shared/http';
import { errors } from '#shared/responses';
import { requireBrowser } from '../browser-only';
import { downloadAttachment } from './blobs';
import { BROWSER_ONLY } from './browser-message';
import { mailComposeRoutes } from './compose-routes';
import { mailRuleRoutes } from './rules-routes';
import { mailExtraRoutes } from './extras-routes';
import { mailSettingsRoutes } from './settings-routes';
import { mailSignatureRoutes } from './signatures-routes';
import { getThread, listMessages } from './read';
import { organiseMessages } from './organise';
import { MailActionResponse, mailActionBody } from './organise-model';
import {
  attachmentParams,
  attachmentQuery,
  listMessagesQuery,
  MailMessagePageResponse,
  MailThreadResponse,
  threadParams,
} from './read-model';
import {
  linkMailBody,
  MailFolderListResponse,
  MailLinkResponse,
  MailStatusResponse,
} from './model';
import { getMailStatus, linkMailbox, listMailFolders, unlinkMailbox } from './service';

// The instance owner's own mail, until members have mailboxes of their own. No route takes
// another person's id, and none is an MCP tool.
export const mailRoutes = new Elysia({ name: 'pro-mail', detail: { tags: ['Mail'] } })
  .use(authContext)
  .use(mailComposeRoutes)
  .use(mailRuleRoutes)
  .use(mailSettingsRoutes)
  .use(mailExtraRoutes)
  .use(mailSignatureRoutes)

  .get(
    '/mail/status',
    ({ user, request }) => {
      requireBrowser(request, BROWSER_ONLY);
      return getMailStatus(requireGod(user).id);
    },
    {
      response: { 200: MailStatusResponse, ...errors(401, 403) },
      detail: { summary: 'Check your mail connection' },
    },
  )

  .post(
    '/mail/link',
    async ({ user, request, body, set }) => {
      requireBrowser(request, BROWSER_ONLY);
      const linked = await linkMailbox(requireGod(user).id, body.email);
      set.status = 201;
      return linked;
    },
    {
      body: linkMailBody,
      response: { 201: MailLinkResponse, ...errors(400, 401, 403, 404, 409, 502) },
      detail: { summary: 'Connect your mailbox' },
    },
  )

  .delete(
    '/mail/link',
    async ({ user, request }) => {
      requireBrowser(request, BROWSER_ONLY);
      await unlinkMailbox(requireGod(user).id);
      return noContent();
    },
    { response: { ...errors(401, 403) }, detail: { summary: 'Disconnect your mailbox' } },
  )

  .get(
    '/mail/folders',
    ({ user, request }) => {
      requireBrowser(request, BROWSER_ONLY);
      return listMailFolders(requireGod(user).id);
    },
    {
      response: { 200: MailFolderListResponse, ...errors(401, 403, 404, 502) },
      detail: { summary: 'List your mail folders' },
    },
  )

  .get(
    '/mail/messages',
    ({ user, request, query }) => {
      requireBrowser(request, BROWSER_ONLY);
      return listMessages(requireGod(user).id, query);
    },
    {
      query: listMessagesQuery,
      response: { 200: MailMessagePageResponse, ...errors(400, 401, 403, 404, 502) },
      detail: { summary: 'List or search your mail' },
    },
  )

  .get(
    '/mail/threads/:threadId',
    ({ user, request, params }) => {
      requireBrowser(request, BROWSER_ONLY);
      return getThread(requireGod(user).id, params.threadId);
    },
    {
      params: threadParams,
      response: { 200: MailThreadResponse, ...errors(401, 403, 404, 502) },
      detail: { summary: 'Read a conversation' },
    },
  )

  .get(
    '/mail/attachments/:blobId',
    ({ user, request, params, query }) => {
      requireBrowser(request, BROWSER_ONLY);
      return downloadAttachment(requireGod(user).id, params.blobId, query.name);
    },
    {
      params: attachmentParams,
      query: attachmentQuery,
      detail: { summary: 'Download an attachment of your mail' },
    },
  )

  .post(
    '/mail/messages/actions',
    ({ user, request, body }) => {
      requireBrowser(request, BROWSER_ONLY);
      return organiseMessages(requireGod(user).id, body);
    },
    {
      body: mailActionBody,
      response: { 200: MailActionResponse, ...errors(400, 401, 403, 404, 409, 502) },
      detail: { summary: 'Mark, move or delete your mail' },
    },
  );
