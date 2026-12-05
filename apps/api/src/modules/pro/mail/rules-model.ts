import { t } from 'elysia';
import { FOLDER_ID } from './read-model';

const field = t.Union([t.Literal('sender'), t.Literal('subject'), t.Literal('body')]);
const operator = t.Union([t.Literal('contains'), t.Literal('exact')]);

export const ruleBody = t.Object(
  {
    field,
    operator,
    value: t.String({ minLength: 1, maxLength: 500 }),
    action: t.Union([
      t.Literal('move'),
      t.Literal('forward'),
      t.Literal('spam'),
      t.Literal('trash'),
    ]),
    folder: t.Optional(t.String({ pattern: FOLDER_ID })),
    forwardTo: t.Optional(t.String({ format: 'email', maxLength: 254 })),
    keepCopy: t.Optional(t.Boolean()),
    priority: t.Integer({ minimum: 0, maximum: 1000 }),
  },
  { additionalProperties: false },
);

export const ruleParams = t.Object({ ruleId: t.String({ pattern: '^[A-Za-z0-9_-]{1,200}$' }) });
export const folderBody = t.Object(
  { name: t.String({ minLength: 1, maxLength: 80 }) },
  { additionalProperties: false },
);

const Nullable = t.Union([t.String(), t.Null()]);

export const RuleListResponse = t.Array(
  t.Object({
    id: t.String(),
    field,
    operator,
    value: t.String(),
    action: t.Union([
      t.Literal('move'),
      t.Literal('forward'),
      t.Literal('spam'),
      t.Literal('trash'),
      t.Literal('reject'),
    ]),
    folder: Nullable,
    forwardTo: Nullable,
    keepCopy: t.Boolean(),
    priority: t.Number(),
  }),
);
export const RuleIdResponse = t.Object({ id: t.String() });
export const FolderCreatedResponse = t.Object({ id: t.String(), name: t.String() });
