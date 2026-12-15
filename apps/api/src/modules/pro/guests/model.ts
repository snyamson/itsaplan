import { t } from 'elysia';
import { documentCommentBody } from '../../documents/model';

export const LINK_LEVELS = ['view', 'comment', 'edit'] as const;

const level = t.UnionEnum(LINK_LEVELS, {
  description:
    'What people with the link may do: read only, read and comment, or also edit the text.',
});

export const linkAccessBody = t.Object({ access: level });

export const linkAccessResponse = t.Object({
  access: level,
  guestsAllowed: t.Boolean({
    description: 'Whether the instance lets people with a link comment or edit.',
  }),
});

export const guestLevelResponse = t.Object({ access: level });

const token = t.String({ format: 'uuid' });
export const guestPageParams = t.Object({ token, documentId: t.Numeric() });
export const guestCommentParams = t.Object({
  token,
  documentId: t.Numeric(),
  commentId: t.String({ format: 'uuid' }),
});
export const guestCommentBody = t.Composite([
  documentCommentBody,
  t.Object({ guestName: t.String({ minLength: 1, maxLength: 80 }) }),
]);
export const guestTokenParams = t.Object({ token });
