import { db, documentLinkAccess, projectDocument } from '@repo/db';
import { eq } from 'drizzle-orm';
import { Elysia } from 'elysia';
import { authContext } from '#shared/auth-context';
import { guards } from '#shared/guards';
import { HttpError } from '#shared/lib';
import { commonErrors, errors } from '#shared/responses';
import { getSharingSettings } from '#modules/settings/service';
import { spaceGuard } from '#modules/documents/space';
import { assertDocumentSharingEnabled } from '#modules/share/index';
import { shareDocumentParams } from '#modules/share/model';
import { shareableDocumentSpace, sharedDocumentPages } from '#modules/share/service';
import { linkLevel } from './level';
import { linkAccessBody, linkAccessResponse } from './model';

// The level of a page's public link, read and set by whoever manages its link.
export const guestAccessRoutes = new Elysia({
  name: 'pro-guest-link-access',
  detail: { tags: ['Share'] },
})
  .use(authContext)
  .use(guards)
  .macro({
    linkDocument: spaceGuard(
      'Document not found',
      (params) => shareableDocumentSpace(Number(params.documentId)),
      { whileOff: true },
    ),
    newLinkAccess: spaceGuard(
      'Document not found',
      (params) => shareableDocumentSpace(Number(params.documentId)),
      { check: assertDocumentSharingEnabled },
    ),
  })

  .get(
    '/documents/:documentId/share/access',
    async ({ params }) => {
      const [row] = await db
        .select({ token: projectDocument.shareToken })
        .from(projectDocument)
        .where(eq(projectDocument.id, params.documentId));
      const settings = await getSharingSettings();
      const access = row?.token ? await linkLevel(params.documentId, row.token) : 'view';
      return { access, guestsAllowed: settings.guests };
    },
    {
      params: shareDocumentParams,
      linkDocument: 'edit',
      response: { 200: linkAccessResponse, ...commonErrors },
      detail: { summary: 'What the link of a document allows' },
    },
  )

  .put(
    '/documents/:documentId/share/access',
    async ({ params, body }) => {
      const settings = await getSharingSettings();
      if (body.access !== 'view' && !settings.guests)
        throw new HttpError(403, 'This instance does not let people with a link comment or edit');
      const [row] = await db
        .select({ token: projectDocument.shareToken })
        .from(projectDocument)
        .where(eq(projectDocument.id, params.documentId));
      if (!row?.token || !(await sharedDocumentPages(row.token)))
        throw new HttpError(409, 'Turn the public link on first');
      if (body.access === 'view')
        await db
          .delete(documentLinkAccess)
          .where(eq(documentLinkAccess.documentId, params.documentId));
      else {
        // A guest who can edit could type the key of any issue, which the page then shows. Linked
        // issues stay off until the owner turns them on again.
        if (body.access === 'edit')
          await db
            .update(projectDocument)
            .set({ shareIncludeIssues: false })
            .where(eq(projectDocument.id, params.documentId));
        await db
          .insert(documentLinkAccess)
          .values({ documentId: params.documentId, token: row.token, access: body.access })
          .onConflictDoUpdate({
            target: documentLinkAccess.documentId,
            set: { token: row.token, access: body.access },
          });
      }
      return { access: body.access, guestsAllowed: settings.guests };
    },
    {
      params: shareDocumentParams,
      body: linkAccessBody,
      newLinkAccess: 'edit',
      response: { 200: linkAccessResponse, ...commonErrors, ...errors(409) },
      detail: { summary: 'Set what the link of a document allows' },
    },
  );
