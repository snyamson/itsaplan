import {
  setInstanceBrand,
  setPersonalWorkspaces,
  setRegistrationEmailPolicy,
  setWorkspaceScim,
} from '@repo/auth';
import { extendAuth } from '@repo/auth/extensions';
import { setOwnedWorkspaceLimit } from '#shared/limits';
import { setPermissionExtensions } from '#shared/permissions';
import { setRequestTracker } from '#shared/request-tracker';
import { onAutoJoin } from '#modules/join-requests/auto-join';
import { setInviteEmailPolicy } from '#modules/invites/email-policy';
import { setScimEmailPolicy } from '#modules/scim/email-policy';
import { recordAutoJoin, signInAudit, trackAuditedRequest } from './audit';
import { instanceBrandProvider } from './brand/service';
import { installBudgets } from './budgets/install';
import { installForms, startFormSweep } from './forms/install';
import { installHttpTools } from './http-tools/install';
import { installCustomTools } from './custom-tools/install';
import { installClaudeCode } from './claude-code/install';
import { installSso } from './sso/install';
import { installSchedules } from './schedules/install';
import { installWorkflows, startWorkflowTimer } from './workflows/install';
import { inviteEmailAllowed, registrationEmailPolicy, scimEmailAllowed } from './email-domains';

// The extension hooks of the Pro features, installed once before the api listens
// (src/index.ts). Tests run the core defaults and install the hooks they exercise.
export function installPro(): void {
  setOwnedWorkspaceLimit(0);
  setPersonalWorkspaces();
  // A role may read the templates until it is given more; changing them is for the workspace's
  // owner and admins and the roles that are granted it.
  setPermissionExtensions([
    { resource: 'document_templates', after: 'documents', grants: ['read'] },
  ]);
  installBudgets();
  installHttpTools();
  installCustomTools();
  installClaudeCode();
  installSchedules();
  installWorkflows();
  startWorkflowTimer();
  installForms();
  startFormSweep();
  setRequestTracker(trackAuditedRequest);
  onAutoJoin((joined) => recordAutoJoin(joined));
  extendAuth({ plugins: [signInAudit] });
  installSso();
  setWorkspaceScim();
  setInstanceBrand(instanceBrandProvider);
  setInviteEmailPolicy(inviteEmailAllowed);
  setScimEmailPolicy(scimEmailAllowed);
  setRegistrationEmailPolicy(registrationEmailPolicy);
}
