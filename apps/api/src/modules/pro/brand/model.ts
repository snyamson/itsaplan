import { t } from 'elysia';

export const BrandResponse = t.Object({
  name: t.Nullable(t.String()),
  logoUrl: t.Nullable(t.String()),
});

export const brandBody = t.Object({ name: t.String({ maxLength: 60 }) });

export const brandLogoBody = t.Object({ file: t.File() });

export const brandLogoParams = t.Object({ id: t.String() });
