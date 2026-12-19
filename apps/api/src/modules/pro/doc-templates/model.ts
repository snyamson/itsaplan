import { t } from 'elysia';

const kind = t.Union([t.Literal('page'), t.Literal('block')]);

export const workspaceTemplatesParams = t.Object({ workspaceId: t.Numeric() });
export const templateParams = t.Object({ templateId: t.Numeric() });
export const listQuery = t.Object({ kind: t.Optional(kind) });

export const createBody = t.Object({
  kind,
  name: t.String({ minLength: 1, maxLength: 120 }),
  content: t.Record(t.String(), t.Any(), { description: "The page as the editor's JSON." }),
});
export const importQuery = t.Object({ kind, name: t.Optional(t.String({ maxLength: 120 })) });
export const importBody = t.Object({
  file: t.File({ description: 'A .md, .docx or .pdf file.' }),
});
export const renameBody = t.Object({ name: t.String({ minLength: 1, maxLength: 120 }) });

const summary = {
  id: t.Number(),
  kind,
  name: t.String(),
  createdAt: t.String(),
};
export const TemplateResponse = t.Object(summary);
export const TemplateContentResponse = t.Object({
  ...summary,
  content: t.Record(t.String(), t.Any()),
});
export const TemplatesResponse = t.Object({
  items: t.Array(TemplateResponse),
  canChange: t.Boolean(),
});
