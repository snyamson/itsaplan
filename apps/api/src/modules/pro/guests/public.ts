import { Elysia, t } from 'elysia';
import {
  collaborationQuery,
  collaborationSaveBody,
  collaborationSaveResponse,
  collaborationSessionResponse,
  collaborationStepsResponse,
  documentCommentResponse,
  documentCommentUpdateBody,
} from '#modules/documents/model';
import { errors } from '#shared/responses';
import {
  guestAddComment,
  guestComments,
  guestLevel,
  guestRevision,
  guestSave,
  guestSession,
  guestSteps,
  guestUpdateComment,
  limit,
} from './service';
import {
  guestCommentBody,
  guestCommentParams,
  guestLevelResponse,
  guestPageParams,
  guestTokenParams,
} from './model';

// What people with a page's public link reach beyond reading it. Mounted beside the public
// forms, with no session: the token in the address is the credential, and the session of
// someone who also has an account is not looked at.
export const guestRoutes = new Elysia({
  name: 'pro-guest-links',
  detail: { tags: ['Share'] },
})
  .get(
    '/share/document/:token/access',
    async ({ params, request, set }) => {
      limit(request, params.token, 'read');
      set.headers['cache-control'] = 'no-store';
      return { access: await guestLevel(params.token) };
    },
    {
      params: guestTokenParams,
      response: { 200: guestLevelResponse, ...errors(400, 404, 429) },
      detail: { summary: 'What a document link allows' },
    },
  )

  .get(
    '/share/document/:token/documents/:documentId/rev',
    async ({ params, request, set }) => {
      limit(request, params.token, 'read');
      set.headers['cache-control'] = 'no-store';
      return { rev: await guestRevision(params.token, params.documentId) };
    },
    {
      params: guestPageParams,
      response: { 200: t.Object({ rev: t.String() }), ...errors(400, 403, 404, 429) },
      detail: {
        summary: 'Read the change marker of a shared document',
        description:
          'A marker that moves when the link level, the page, its editing session or its comments change. Compare it with the previous one and read the rest when it differs.',
      },
    },
  )

  .get(
    '/share/document/:token/documents/:documentId/comments',
    ({ params, request, set }) => {
      limit(request, params.token, 'read');
      set.headers['cache-control'] = 'no-store';
      return guestComments(params.token, params.documentId, request.headers);
    },
    {
      params: guestPageParams,
      response: { 200: t.Array(documentCommentResponse), ...errors(400, 403, 404, 429) },
      detail: { summary: 'Read the comments of a shared document' },
    },
  )

  .post(
    '/share/document/:token/documents/:documentId/comments',
    ({ params, body, request, set }) => {
      limit(request, params.token, 'comment');
      set.status = 201;
      return guestAddComment(params.token, params.documentId, request.headers, body);
    },
    {
      params: guestPageParams,
      body: guestCommentBody,
      response: { 201: t.Object({ id: t.String() }), ...errors(400, 403, 404, 409, 429) },
      detail: { summary: 'Comment on a shared document' },
    },
  )

  .patch(
    '/share/document/:token/documents/:documentId/comments/:commentId',
    ({ params, body, request }) => {
      limit(request, params.token, 'comment');
      return guestUpdateComment(
        params.token,
        params.documentId,
        params.commentId,
        request.headers,
        body,
      );
    },
    {
      params: guestCommentParams,
      body: documentCommentUpdateBody,
      response: { 200: t.Object({ ok: t.Boolean() }), ...errors(400, 403, 404, 429) },
      detail: { summary: 'Edit your own comment or resolve a thread of a shared document' },
    },
  )

  .post(
    '/share/document/:token/documents/:documentId/session',
    ({ params, request }) => {
      limit(request, params.token, 'open');
      return guestSession(params.token, params.documentId);
    },
    {
      params: guestPageParams,
      response: { 200: collaborationSessionResponse, ...errors(400, 403, 404, 409, 429) },
      detail: { summary: 'Join the editing session of a shared document' },
    },
  )

  .get(
    '/share/document/:token/documents/:documentId/steps',
    ({ params, query, request, set }) => {
      limit(request, params.token, 'read');
      set.headers['cache-control'] = 'no-store';
      return guestSteps(params.token, params.documentId, query.epoch, query.version);
    },
    {
      params: guestPageParams,
      query: collaborationQuery,
      response: { 200: collaborationStepsResponse, ...errors(400, 403, 404, 409, 429) },
      detail: { summary: 'Receive the changes of a shared document' },
    },
  )

  .post(
    '/share/document/:token/documents/:documentId/steps',
    ({ params, body, request }) => {
      limit(request, params.token, 'save');
      return guestSave(params.token, params.documentId, body);
    },
    {
      params: guestPageParams,
      body: collaborationSaveBody,
      response: { 200: collaborationSaveResponse, ...errors(400, 403, 404, 409, 429) },
      detail: { summary: 'Save the changes of a shared document' },
    },
  );
