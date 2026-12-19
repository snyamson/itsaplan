'use client';

import { Star } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { useWorkflowFavorite } from './overview.service';

// The star of a workflow: whether it is among the person's favorites.
export default function WorkflowFavoriteButton({
  projectKey,
  workflowId,
  isFavorite,
}: {
  projectKey: string;
  workflowId: number;
  isFavorite: boolean;
}) {
  const t = useTranslations('pro.workflows');
  const toggle = useWorkflowFavorite(projectKey, workflowId);
  return (
    <Button
      size="icon"
      variant="ghost"
      aria-pressed={isFavorite}
      aria-label={isFavorite ? t('unfavorite') : t('favorite')}
      disabled={toggle.isPending}
      onClick={() => toggle.mutate(!isFavorite)}
    >
      <Star className={cn(isFavorite && 'fill-current text-amber-500')} />
    </Button>
  );
}
