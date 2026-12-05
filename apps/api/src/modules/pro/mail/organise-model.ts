import { t } from 'elysia';
import { FOLDER_ID } from './read-model';

export const mailActionBody = t.Object(
  {
    ids: t.Array(t.String({ minLength: 1, maxLength: 300 }), { minItems: 1, maxItems: 100 }),
    action: t.Union([
      t.Literal('read'),
      t.Literal('unread'),
      t.Literal('star'),
      t.Literal('unstar'),
      t.Literal('archive'),
      t.Literal('trash'),
      t.Literal('junk'),
      t.Literal('inbox'),
      t.Literal('move'),
      t.Literal('delete'),
    ]),
    folder: t.Optional(t.String({ pattern: FOLDER_ID })),
  },
  { additionalProperties: false },
);

export const MailActionResponse = t.Object({
  done: t.Array(t.String()),
  failed: t.Array(t.String()),
});
