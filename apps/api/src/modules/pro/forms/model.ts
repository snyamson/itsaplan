import { t } from 'elysia';
import { pageQueryFields, pageResponse } from '#shared/pagination';
import { idListQuery } from '#shared/schemas';
import { MAX_FIELDS } from './fields';

const fieldType = t.Union([
  t.Literal('text'),
  t.Literal('long'),
  t.Literal('choice'),
  t.Literal('checkbox'),
]);
const formField = t.Object({
  id: t.String({ pattern: '^[a-z0-9]{1,20}$' }),
  label: t.String({ minLength: 1, maxLength: 100 }),
  type: fieldType,
  required: t.Boolean(),
  options: t.Optional(t.Array(t.String({ minLength: 1, maxLength: 100 }), { maxItems: 20 })),
});

export const formBody = t.Object({
  name: t.String({ minLength: 1, maxLength: 100 }),
  intro: t.String({ maxLength: 2000 }),
  fields: t.Array(formField, { maxItems: MAX_FIELDS }),
  active: t.Boolean(),
});

export const FormResponse = t.Object({
  id: t.Number(),
  slug: t.String(),
  name: t.String(),
  intro: t.String(),
  fields: t.Array(formField),
  active: t.Boolean(),
  createdAt: t.String(),
});
export const FormsResponse = t.Object({ open: t.Boolean(), forms: t.Array(FormResponse) });

export const formParams = t.Object({ projectKey: t.String(), formId: t.Numeric() });
export const requestParams = t.Object({ projectKey: t.String(), requestId: t.Numeric() });
export const fileParams = t.Object({
  projectKey: t.String(),
  requestId: t.Numeric(),
  fileId: t.Numeric(),
});
export const requestsQuery = t.Object({
  ...pageQueryFields,
  tab: t.Union([
    t.Literal('waiting'),
    t.Literal('snoozed'),
    t.Literal('in_progress'),
    t.Literal('decided'),
  ]),
});

const requestSummary = {
  id: t.Number(),
  status: t.String(),
  name: t.String(),
  email: t.String(),
  subject: t.String(),
  issueId: t.Nullable(t.Number()),
  snoozedUntil: t.Nullable(t.String()),
  createdAt: t.String(),
};
export const RequestResponse = t.Object(requestSummary);
export const RequestPageResponse = pageResponse(RequestResponse);

export const acrossQuery = t.Object({
  ...requestsQuery.properties,
  workspaceId: t.Optional(t.Numeric()),
  projectIds: idListQuery('Comma-separated ids of the projects to list.'),
});

export const AcrossResponse = pageResponse(
  t.Object({ ...requestSummary, projectId: t.Number(), projectKey: t.String() }),
);

const answer = t.Object({ label: t.String(), type: fieldType, value: t.String() });
const message = t.Object({
  id: t.Number(),
  fromSender: t.Boolean(),
  authorName: t.String(),
  body: t.String(),
  createdAt: t.String(),
});
export const RequestDetailResponse = t.Object({
  ...requestSummary,
  form: t.Nullable(t.String()),
  issueNumber: t.Nullable(t.Number()),
  message: t.String(),
  answers: t.Array(answer),
  messages: t.Array(message),
  files: t.Array(t.Object({ id: t.Number(), filename: t.String(), sizeBytes: t.Number() })),
});

export const replyBody = t.Object({ body: t.String({ minLength: 1, maxLength: 5000 }) });
export const mergeBody = t.Object({ issueId: t.Number() });
export const snoozeBody = t.Object({ until: t.Nullable(t.String({ format: 'date-time' })) });
export const RepliedResponse = t.Object({ emailed: t.Boolean() });

const heading = t.Object({
  name: t.String(),
  address: t.String(),
  logoLight: t.Boolean(),
  logoDark: t.Boolean(),
});
export const PublicFormResponse = t.Object({
  name: t.String(),
  intro: t.String(),
  fields: t.Array(formField),
  portal: heading,
});
export const SubmittedResponse = t.Object({ token: t.String() });
export const ThreadResponse = t.Object({
  subject: t.String(),
  status: t.String(),
  message: t.String(),
  answers: t.Array(answer),
  createdAt: t.String(),
  messages: t.Array(message),
  portal: heading,
});
export const PublicPortalResponse = t.Object({
  name: t.String(),
  logoLight: t.Boolean(),
  logoDark: t.Boolean(),
  forms: t.Array(t.Object({ slug: t.String(), name: t.String(), intro: t.String() })),
});

export const portalBody = t.Object({
  enabled: t.Boolean(),
  name: t.String({ maxLength: 100 }),
  address: t.Nullable(t.String({ pattern: '^([a-zA-Z0-9][a-zA-Z0-9-]{1,38}[a-zA-Z0-9])?$' })),
});
export const PortalResponse = t.Object({
  enabled: t.Boolean(),
  name: t.String(),
  address: t.Nullable(t.String()),
  link: t.String(),
  logoLight: t.Boolean(),
  logoDark: t.Boolean(),
});
export const logoParams = t.Object({
  workspaceId: t.Numeric(),
  theme: t.Union([t.Literal('light'), t.Literal('dark')]),
});
export const logoBody = t.Object({ file: t.File({ maxSize: '2m' }) });
