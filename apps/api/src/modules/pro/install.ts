import {
  setInstanceBrand,
  setPersonalWorkspaces,
  setRegistrationEmailPolicy,
  setWorkspaceScim,
} from '@repo/auth';
import { extendAuth } from '@repo/auth/extensions';
import { setOwnedWorkspaceLimit } from '#shared/limits';
import { setRequestTracker } from '#shared/request-tracker';
import { setInviteEmailPolicy } from '#modules/invites/email-policy';
import { setScimEmailPolicy } from '#modules/scim/email-policy';
import { signInAudit, trackAuditedRequest } from './audit';
import { instanceBrandProvider } from './brand/service';
import { installBudgets } from './budgets/install';
import { installForms, startFormSweep } from './forms/install';
import { installHttpTools } from './http-tools/install';
import { installSso } from './sso/install';
import { installSchedules } from './schedules/install';
import { installWorkflows, startWorkflowTimer } from './workflows/install';
import { inviteEmailAllowed, registrationEmailPolicy, scimEmailAllowed } from './email-domains';

// The extension hooks of the Pro features, installed once before the api listens
// (src/index.ts). Tests run the core defaults and install the hooks they exercise.
export function installPro(): void {
  setOwnedWorkspaceLimit(0);
  setPersonalWorkspaces();
  installBudgets();
  installHttpTools();
  installSchedules();
  installWorkflows();
  startWorkflowTimer();
  installForms();
  startFormSweep();
  setRequestTracker(trackAuditedRequest);
  extendAuth({ plugins: [signInAudit] });
  installSso();
  setWorkspaceScim();
  setInstanceBrand(instanceBrandProvider);
  setInviteEmailPolicy(inviteEmailAllowed);
  setScimEmailPolicy(scimEmailAllowed);
  setRegistrationEmailPolicy(registrationEmailPolicy);
}
