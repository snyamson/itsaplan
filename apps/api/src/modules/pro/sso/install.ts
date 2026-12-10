import { extendAuth } from '@repo/auth/extensions';
import { ssoPlugin, ssoSchema, SSO_CLOSED_PATHS } from './plugin';

export function installSso(): void {
  extendAuth({ plugins: [ssoPlugin], schema: ssoSchema, disabledPaths: SSO_CLOSED_PATHS });
}
