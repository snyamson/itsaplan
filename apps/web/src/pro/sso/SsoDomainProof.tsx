'use client';

import { BadgeCheck } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import CopyableValue from '@/components/common/page/CopyableValue';
import SettingsCard from '@/components/common/page/SettingsCard';
import SettingsSection from '@/components/common/page/SettingsSection';
import { Button } from '@/components/ui/button';
import { useVerifySso, type SsoSettings } from './sso.service';

// Single sign-on works for a domain only once its DNS holds the record shown here.
export default function SsoDomainProof({
  workspaceId,
  saved,
}: {
  workspaceId: number;
  saved: SsoSettings;
}) {
  const t = useTranslations('pro.sso');
  const tCommon = useTranslations('common');
  const verify = useVerifySso(workspaceId);
  if (saved.verified || !saved.proof) {
    return (
      <SettingsSection title={t('proof')}>
        <p className="flex items-center gap-2 text-sm">
          <BadgeCheck className="size-4 text-emerald-600" />
          {t('verified', { domain: saved.domain ?? '' })}
        </p>
      </SettingsSection>
    );
  }
  return (
    <SettingsSection title={t('proof')} description={t('proofHint')}>
      <SettingsCard className="space-y-4 p-4">
        <CopyableValue
          title={t('proofHost')}
          value={saved.proof.host}
          copyLabel={tCommon('copy')}
        />
        <CopyableValue
          title={t('proofValue')}
          value={saved.proof.value}
          copyLabel={tCommon('copy')}
        />
        <Button
          type="button"
          size="sm"
          disabled={verify.isPending}
          onClick={() =>
            verify.mutate(undefined, {
              onSuccess: () => toast.success(t('verifiedToast')),
              onError: (error) => toast.error(error.message),
            })
          }
        >
          {t('check')}
        </Button>
      </SettingsCard>
    </SettingsSection>
  );
}
