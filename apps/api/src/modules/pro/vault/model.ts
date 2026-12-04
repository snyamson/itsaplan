import { t } from 'elysia';

const closed = { additionalProperties: false };
const base64 = (maxLength: number) => t.String({ minLength: 1, maxLength });

const wrappedKey = t.Object(
  {
    iv: base64(40),
    ct: base64(200),
    kdf: t.Object(
      {
        alg: t.Literal('argon2id'),
        m: t.Integer({ minimum: 8192, maximum: 1_048_576 }),
        t: t.Integer({ minimum: 1, maximum: 10 }),
        p: t.Integer({ minimum: 1, maximum: 4 }),
        salt: base64(64),
      },
      closed,
    ),
  },
  closed,
);

// The shape of a sealed vault. Only ciphertext and what is needed to derive its keys.
const vaultFile = t.Object(
  {
    v: t.Literal(1),
    createdAt: t.Number(),
    updatedAt: t.Number(),
    keys: t.Object({ password: wrappedKey, recovery: wrappedKey }, closed),
    items: t.Object({ iv: base64(40), ct: base64(2_000_000) }, closed),
  },
  closed,
);

export const saveVaultBody = t.Object(
  { version: t.Integer({ minimum: 0 }), file: vaultFile },
  closed,
);
export const VaultResponse = t.Object({ version: t.Integer(), file: t.Nullable(vaultFile) });
export const VaultSavedResponse = t.Object({ version: t.Integer() });
export const vaultCopyParams = t.Object({ version: t.Numeric() });
export const VaultCopyListResponse = t.Array(
  t.Object({ version: t.Integer(), savedAt: t.String() }),
);
export const VaultCopyResponse = t.Object({ file: vaultFile });
