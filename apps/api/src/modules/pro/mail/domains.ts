import { engineJson } from './engine';
import { requireMailbox } from './mailbox';

interface EngineDomain {
  id: string;
  hostname: string;
  status: string;
  sendingProvider: string;
  receivingProvider: string;
}

interface EngineCheck {
  record: string;
  label: string;
  status: string;
  found: string[];
}

const ORDER = ['mx', 'spf', 'dkim', 'dmarc'] as const;

export async function listDomains(userId: string) {
  const { config, userId: engineUser } = await requireMailbox(userId);
  const { domains } = await engineJson<{ domains: EngineDomain[] }>(
    config,
    engineUser,
    '/api/domains',
  );
  // Each domain's records are looked up on the public internet, so one slow or failing
  // lookup must not hide the others.
  return Promise.all(
    domains.map(async (domain) => {
      const base = {
        id: domain.id,
        hostname: domain.hostname,
        status: domain.status,
        receiving: domain.receivingProvider,
        sending: domain.sendingProvider,
      };
      try {
        const { dns } = await engineJson<{
          dns: {
            routing: { missing: { type?: string }[] };
            audit?: Record<string, EngineCheck>;
          };
        }>(config, engineUser, `/api/domains/${encodeURIComponent(domain.id)}/dns`);
        return {
          ...base,
          missingRouting: dns.routing.missing.flatMap((record) =>
            record.type ? [record.type] : [],
          ),
          checks: ORDER.flatMap((name) => {
            const check = dns.audit?.[name];
            return check
              ? [{ record: name, label: check.label, status: check.status, found: check.found }]
              : [];
          }),
        };
      } catch {
        return { ...base, missingRouting: [], checks: [], unchecked: true };
      }
    }),
  );
}

export async function addDomain(userId: string, hostname: string) {
  const { config, userId: engineUser } = await requireMailbox(userId);
  const created = await engineJson<{ domain?: { id?: string } }>(
    config,
    engineUser,
    '/api/domains',
    {
      method: 'POST',
      json: { hostname: hostname.trim().toLowerCase(), enableRouting: true, enableSending: true },
    },
  );
  return { id: created.domain?.id ?? null };
}

// A record that would replace the service that receives mail is refused until the person
// says so (replaceMx), and the refusal comes back as the engine worded it.
export async function setupDomainRecord(
  userId: string,
  domainId: string,
  input: { record: string; replaceMx?: boolean },
) {
  const { config, userId: engineUser } = await requireMailbox(userId);
  await engineJson(
    config,
    engineUser,
    `/api/domains/${encodeURIComponent(domainId)}/dns/setup`,
    { method: 'POST', json: { record: input.record, replaceMx: input.replaceMx === true } },
    { timeoutMs: 60_000 },
  );
  return { ok: true };
}
