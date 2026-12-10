'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import ConfirmDialog from '@/components/common/overlay/ConfirmDialog';
import SettingsCard from '@/components/common/page/SettingsCard';
import SettingsRow from '@/components/common/page/SettingsRow';
import SettingsSection from '@/components/common/page/SettingsSection';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import SsoOidcFields, { type OidcDraft } from './SsoOidcFields';
import SsoSamlFields, { type SamlDraft } from './SsoSamlFields';
import { useRemoveSso, useSaveSso, type SsoSettings, type SsoType } from './sso.service';

export default function SsoForm({
  workspaceId,
  saved,
}: {
  workspaceId: number;
  saved: SsoSettings;
}) {
  const t = useTranslations('pro.sso');
  const tSso = useTranslations('sections.previews.sso');
  const tCommon = useTranslations('common');
  const save = useSaveSso(workspaceId);
  const remove = useRemoveSso(workspaceId);
  const [type, setType] = useState<SsoType>(saved.type ?? 'saml');
  const [domain, setDomain] = useState(saved.domain ?? '');
  const [saml, setSaml] = useState<SamlDraft>({
    entityId: saved.saml?.entityId ?? '',
    signInUrl: saved.saml?.signInUrl ?? '',
    certificate: saved.saml?.certificate ?? '',
  });
  const [oidc, setOidc] = useState<OidcDraft>({
    issuer: saved.oidc?.issuer ?? '',
    clientId: saved.oidc?.clientId ?? '',
    clientSecret: '',
  });
  const [removing, setRemoving] = useState(false);

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        save.mutate(
          { type, domain: domain.trim(), ...(type === 'saml' ? { saml } : { oidc }) },
          {
            onSuccess: () => toast.success(t('saved')),
            onError: (error) => toast.error(error.message),
          },
        );
      }}
    >
      <SettingsSection title={tSso('provider')}>
        <SettingsCard className="divide-y divide-border/60">
          <SettingsRow
            title={t('type')}
            description=""
            control={
              <Select value={type} onValueChange={(next) => setType(next as SsoType)}>
                <SelectTrigger aria-label={t('type')} className="w-40 sm:w-72">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="saml">{t('saml')}</SelectItem>
                  <SelectItem value="oidc">{t('oidc')}</SelectItem>
                </SelectContent>
              </Select>
            }
          />
          <SettingsRow
            title={t('domain')}
            description={t('domainHint')}
            control={
              <Input
                aria-label={t('domain')}
                dir="ltr"
                placeholder="example.com"
                className="w-40 shrink-0 sm:w-72"
                value={domain}
                onChange={(event) => setDomain(event.target.value)}
              />
            }
          />
          {type === 'saml' ? (
            <SsoSamlFields value={saml} onChange={setSaml} />
          ) : (
            <SsoOidcFields
              value={oidc}
              hasSecret={Boolean(saved.oidc?.hasSecret)}
              onChange={setOidc}
            />
          )}
        </SettingsCard>
      </SettingsSection>
      <div className="mt-3 flex gap-2">
        <Button type="submit" size="sm" disabled={save.isPending}>
          {tCommon('save')}
        </Button>
        {saved.configured && (
          <Button type="button" size="sm" variant="outline" onClick={() => setRemoving(true)}>
            {t('remove')}
          </Button>
        )}
      </div>
      {removing && (
        <ConfirmDialog
          title={t('remove')}
          confirmLabel={tCommon('delete')}
          onConfirm={async () => {
            await remove.mutateAsync();
            setRemoving(false);
          }}
          onClose={() => setRemoving(false)}
        >
          <p className="text-sm text-muted-foreground">{t('removeBody')}</p>
        </ConfirmDialog>
      )}
    </form>
  );
}
