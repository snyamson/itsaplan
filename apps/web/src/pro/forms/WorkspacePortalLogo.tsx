'use client';

import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useSetLogo, type Theme } from './portal.service';

export default function WorkspacePortalLogo({
  workspaceId,
  theme,
  set,
}: {
  workspaceId: number;
  theme: Theme;
  set: boolean;
}) {
  const t = useTranslations('sections.previews.portal');
  const forms = useTranslations('pro.forms');
  const logo = useSetLogo(workspaceId, theme);
  const change = (file: File | null) =>
    logo.mutate(file, { onSuccess: () => toast.success(forms('saved')) });
  return (
    <div className="space-y-2">
      <p className="text-sm font-medium">{t(theme)}</p>
      <Input
        type="file"
        aria-label={t(theme)}
        accept="image/png,image/jpeg,image/webp,image/gif"
        disabled={logo.isPending}
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) change(file);
        }}
      />
      {set && (
        <div className="flex items-center gap-3">
          <span className="text-xs text-muted-foreground">{forms('logoSet')}</span>
          <Button size="sm" variant="ghost" onClick={() => change(null)}>
            {forms('removeLogo')}
          </Button>
        </div>
      )}
    </div>
  );
}
