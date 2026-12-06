import { t } from 'elysia';

const Nullable = t.Union([t.String(), t.Null()]);
const id = t.String({ pattern: '^[A-Za-z0-9-]{1,64}$' });
const name = t.String({ minLength: 1, maxLength: 100 });
const html = t.String({ maxLength: 50_000 });

export const SignatureListResponse = t.Object({
  signatures: t.Array(t.Object({ id: t.String(), name: t.String(), html: t.String() })),
  newId: Nullable,
  replyId: Nullable,
});
export const signatureBody = t.Object({ name, html }, { additionalProperties: false });
export const signaturePatch = t.Object(
  { name: t.Optional(name), html: t.Optional(html) },
  { additionalProperties: false },
);
export const signatureParams = t.Object({ signatureId: id });
export const signatureDefaultsBody = t.Object(
  { newId: t.Union([id, t.Null()]), replyId: t.Union([id, t.Null()]) },
  { additionalProperties: false },
);
export const SignatureCreatedResponse = t.Object({ id: t.String() });
