'use client';

import { useTranslations } from 'next-intl';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

export default function WorkflowReviewField({
  targets,
  backTo,
  onChange,
}: {
  // The earlier steps that are not reviews themselves.
  targets: number[];
  backTo: number | undefined;
  onChange: (backTo: number | undefined) => void;
}) {
  const t = useTranslations('pro.workflows');
  return (
    <div className="flex flex-wrap items-center gap-3">
      <label className="flex items-center gap-2 text-sm">
        <Checkbox
          checked={backTo !== undefined}
          onCheckedChange={(on) => onChange(on === true ? targets.at(-1) : undefined)}
        />
        {t('review')}
      </label>
      {backTo !== undefined && (
        <Select value={String(backTo)} onValueChange={(value) => onChange(Number(value))}>
          <SelectTrigger size="sm" aria-label={t('backTo')}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {targets.map((target) => (
              <SelectItem key={target} value={String(target)}>
                {t('step', { number: target + 1 })}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
    </div>
  );
}
