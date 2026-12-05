import { Elysia } from 'elysia';
import { requireGod } from '#shared/access';
import { authContext } from '#shared/auth-context';
import { noContent } from '#shared/http';
import { errors } from '#shared/responses';
import { requireBrowser } from '../browser-only';
import {
  linkMailBody,
  MailFolderListResponse,
  MailLinkResponse,
  MailStatusResponse,
} from './model';
import { getMailStatus, linkMailbox, listMailFolders, unlinkMailbox } from './service';

const BROWSER_ONLY = 'Mail opens in a signed-in browser only';

// The instance owner's own mail, until members have mailboxes of their own. No route takes
// another person's id, and none is an MCP tool.
export const mailRoutes = new Elysia({ name: 'pro-mail', detail: { tags: ['Mail'] } })
  .use(authContext)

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
  );
