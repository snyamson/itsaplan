import { t } from 'elysia';

const param = t.Object({
  name: t.String({
    pattern: '^[A-Za-z][A-Za-z0-9_-]{0,63}$',
    description: 'The name the model passes it by, and the one the request sends.',
  }),
  type: t.Union([t.Literal('string'), t.Literal('number'), t.Literal('boolean')]),
  in: t.Union([t.Literal('path'), t.Literal('query'), t.Literal('body')]),
  required: t.Boolean(),
  description: t.Optional(t.String({ maxLength: 500 })),
});

const definition = {
  title: t.String({ minLength: 1, maxLength: 80, pattern: '\\S' }),
  description: t.String({
    minLength: 1,
    maxLength: 1000,
    pattern: '\\S',
    description: 'What the tool does. The model reads it to decide when to call it.',
  }),
  method: t.Union([
    t.Literal('GET'),
    t.Literal('POST'),
    t.Literal('PUT'),
    t.Literal('PATCH'),
    t.Literal('DELETE'),
  ]),
  path: t.String({
    maxLength: 500,
    description: 'Added to the base URL of the connection. {name} takes a path parameter.',
  }),
  params: t.Array(param, { maxItems: 20 }),
};

export const httpToolBody = t.Object({
  credentialId: t.Number({ description: 'An HTTP API credential of the team.' }),
  ...definition,
});

export const HttpToolResponse = t.Object({
  id: t.Number({ description: 'The configured tool id.' }),
  credentialId: t.Number(),
  ...definition,
});
