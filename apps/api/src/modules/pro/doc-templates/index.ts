import { Elysia, t } from 'elysia';
import { requireUser } from '#shared/access';
import { authContext } from '#shared/auth-context';
import { guards } from '#shared/guards';
import { noContent } from '#shared/http';
import { HttpError } from '#shared/lib';
import { errors } from '#shared/responses';
import { contentOfFile } from './convert';
import {
  createBody,
  importBody,
  importQuery,
  listQuery,
  renameBody,
  templateParams,
  TemplateContentResponse,
  TemplateResponse,
  TemplatesResponse,
  workspaceTemplatesParams,
} from './model';
import {
  createTemplate,
  deleteTemplate,
  getTemplate,
  listTemplates,
  renameTemplate,
} from './service';

// The page templates a new page starts from and the saved blocks "/" puts into a page, kept per
// workspace. Whoever is in the workspace reads them; who changes them is in ./service.
export const documentTemplateRoutes = new Elysia({
  name: 'pro-document-templates',
  detail: { tags: ['Documents'] },
})
  .use(authContext)
  .use(guards)

  .get(
    '/workspaces/:workspaceId/document-templates',
    ({ user, params, query }) =>
      listTemplates(params.workspaceId, requireUser(user).id, query.kind),
    {
      params: workspaceTemplatesParams,
      query: listQuery,
      response: { 200: TemplatesResponse, ...errors(401, 404) },
      detail: { summary: 'List the document templates of a workspace' },
    },
  )

  .post(
    '/workspaces/:workspaceId/document-templates',
    async ({ user, params, body, set }) => {
      const created = await createTemplate(params.workspaceId, requireUser(user).id, body);
      set.status = 201;
      return created;
    },
    {
      params: workspaceTemplatesParams,
      body: createBody,
      response: { 201: TemplateResponse, ...errors(400, 401, 403, 404) },
      detail: { summary: 'Save a page or a block as a template' },
    },
  )

  .post(
    '/workspaces/:workspaceId/document-templates/import',
    async ({ user, params, query, body, set }) => {
      const bytes = Buffer.from(await body.file.arrayBuffer());
      const content = await contentOfFile(body.file.name, bytes);
      const name = query.name?.trim() || body.file.name.replace(/\.[^.]+$/, '');
      if (!name) throw new HttpError(400, 'Name is required');
      const created = await createTemplate(params.workspaceId, requireUser(user).id, {
        kind: query.kind,
        name,
        content,
      });
      set.status = 201;
      return created;
    },
    {
      params: workspaceTemplatesParams,
      query: importQuery,
      body: importBody,
      response: { 201: TemplateResponse, ...errors(400, 401, 403, 404, 413) },
      detail: {
        summary: 'Make a template from a file',
        description: 'A .md, .docx or .pdf file is read as a page, up to 10 MB.',
      },
    },
  )

  .get(
    '/document-templates/:templateId',
    ({ user, params }) => getTemplate(params.templateId, requireUser(user).id),
    {
      params: templateParams,
      response: { 200: TemplateContentResponse, ...errors(401, 404) },
      detail: { summary: 'Read a document template with its content' },
    },
  )

  .patch(
    '/document-templates/:templateId',
    ({ user, params, body }) => renameTemplate(params.templateId, requireUser(user).id, body.name),
    {
      params: templateParams,
      body: renameBody,
      response: { 200: TemplateResponse, ...errors(400, 401, 403, 404) },
      detail: { summary: 'Rename a document template' },
    },
  )

  .delete(
    '/document-templates/:templateId',
    async ({ user, params }) => {
      await deleteTemplate(params.templateId, requireUser(user).id);
      return noContent();
    },
    {
      params: templateParams,
      response: { 204: t.Void(), ...errors(401, 403, 404) },
      detail: { summary: 'Delete a document template' },
    },
  );
