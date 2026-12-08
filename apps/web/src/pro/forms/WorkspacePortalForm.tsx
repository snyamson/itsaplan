'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import CopyableValue from '@/components/common/page/CopyableValue';
import SettingsCard from '@/components/common/page/SettingsCard';
import SettingsRow from '@/components/common/page/SettingsRow';
import SettingsSection from '@/components/common/page/SettingsSection';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { useSavePortal, type PortalSettings } from './portal.service';

export default function WorkspacePortalForm({
  workspaceId,
  saved,
}: {
  workspaceId: number;
  saved: PortalSettings;
}) {
  const t = useTranslations('sections.previews.portal');
  const forms = useTranslations('pro.forms');
  const tCommon = useTranslations('common');
  const save = useSavePortal(workspaceId);
  const [name, setName] = useState(saved.name);
  const [address, setAddress] = useState(saved.address ?? '');
  const put = (enabled: boolean) =>
    save.mutate(
      { enabled, name, address: address.trim() || null },
      { onSuccess: () => toast.success(forms('saved')) },
    );
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        put(saved.enabled);
      }}
    >
      <SettingsSection title={t('general')}>
        <SettingsCard className="divide-y divide-border/60">
          <SettingsRow
            title={t('forms')}
            description={t('formsHint')}
            control={
              <Switch
                aria-label={t('forms')}
                checked={saved.enabled}
                disabled={save.isPending}
                onCheckedChange={put}
              />
            }
          />
          <SettingsRow
            title={t('name')}
            description={t('nameHint')}
            control={
              <Input
                aria-label={t('name')}
                dir="auto"
                maxLength={100}
                className="w-40 shrink-0 sm:w-72"
                value={name}
                onChange={(event) => setName(event.target.value)}
              />
            }
          />
          <SettingsRow
            title={t('address')}
            description={t('addressHint')}
            control={
              <Input
                aria-label={t('address')}
                dir="ltr"
                maxLength={40}
                pattern="[a-zA-Z0-9][a-zA-Z0-9\-]{1,38}[a-zA-Z0-9]"
                className="w-32 shrink-0 sm:w-60"
                value={address}
                onChange={(event) => setAddress(event.target.value)}
              />
            }
          />
          <div className="p-4 pt-0">
            <CopyableValue title={t('link')} value={saved.link} copyLabel={tCommon('copy')} />
          </div>
        </SettingsCard>
      </SettingsSection>
      <Button type="submit" size="sm" className="mt-3" disabled={save.isPending}>
        {tCommon('save')}
      </Button>
    </form>
  );
}
