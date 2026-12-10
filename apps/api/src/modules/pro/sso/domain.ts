import dns from 'node:dns/promises';
import { randomBytes } from 'node:crypto';

export const PROOF_LABEL = '_planner-sso';

// The record the owner adds to prove the domain is theirs: a text record at this host.
export const proofHost = (domain: string) => `${PROOF_LABEL}.${domain}`;
export const proofValue = (token: string) => `planner-sso=${token}`;
export const newProofToken = () => randomBytes(18).toString('base64url');

export async function proofIsPublished(domain: string, token: string): Promise<boolean> {
  const records = await dns.resolveTxt(proofHost(domain)).catch(() => []);
  return records.some((parts) => parts.join('').trim() === proofValue(token));
}
