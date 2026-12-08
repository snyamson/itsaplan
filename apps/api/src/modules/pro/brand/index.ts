import { Elysia } from 'elysia';
import { requireGod } from '#shared/access';
import { authContext } from '#shared/auth-context';
import { errors } from '#shared/responses';
import { BrandResponse, brandBody, brandLogoBody, brandLogoParams } from './model';
import { clearBrandLogo, getBrand, readBrandLogo, setBrandLogo, setBrandName } from './service';

export const brandRoutes = new Elysia({ name: 'brand', detail: { tags: ['Brand'] } })
  .use(authContext)

  // Public: the sign-in page and the app's manifest show the brand without a session.
  .get('/brand', () => getBrand(), {
    response: { 200: BrandResponse },
    detail: { summary: 'Get the name and logo of the instance' },
  })

  .put(
    '/god/brand',
    ({ user, body }) => {
      requireGod(user);
      return setBrandName(body.name);
    },
    {
      body: brandBody,
      response: { 200: BrandResponse, ...errors(400, 401, 403) },
      detail: {
        summary: 'Set the name of the instance',
        description: "An empty name gives the product's. The instance owner only.",
      },
    },
  )

  .post(
    '/god/brand/logo',
    ({ user, body }) => {
      requireGod(user);
      return setBrandLogo(body.file);
    },
    {
      body: brandLogoBody,
      response: { 200: BrandResponse, ...errors(400, 401, 403, 413) },
      detail: { summary: 'Upload the logo of the instance' },
    },
  )

  .delete(
    '/god/brand/logo',
    ({ user }) => {
      requireGod(user);
      return clearBrandLogo();
    },
    {
      response: { 200: BrandResponse, ...errors(401, 403) },
      detail: { summary: 'Remove the logo of the instance' },
    },
  )

  .get(
    '/brand-logos/:id/raw',
    async ({ params }) => {
      const logo = await readBrandLogo(params.id);
      return new Response(logo.body, {
        headers: {
          'Content-Type': logo.contentType,
          'X-Content-Type-Options': 'nosniff',
          'Cache-Control': 'public, max-age=31536000, immutable',
        },
      });
    },
    {
      params: brandLogoParams,
      response: { ...errors(404) },
      detail: { summary: 'Preview the logo of the instance (public, no auth)' },
    },
  );
