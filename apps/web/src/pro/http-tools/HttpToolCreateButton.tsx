'use client';

import { Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';

export default function HttpToolCreateButton({ onCreate }: { onCreate: () => void }) {
  const t = useTranslations('teams.tools');
  return (
    <Button type="button" size="sm" variant="ghost" className="h-8 gap-1.5" onClick={onCreate}>
      <Plus className="size-3.5" />
      {t('ownTool')}
    </Button>
  );
}
