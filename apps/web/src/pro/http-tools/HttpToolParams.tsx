'use client';

import { Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import HttpToolParamRow from './HttpToolParamRow';
import type { HttpParam } from './httpTools.service';

export default function HttpToolParams({
  params,
  onChange,
}: {
  params: HttpParam[];
  onChange: (params: HttpParam[]) => void;
}) {
  const t = useTranslations('pro.httpTools');
  const tool = useTranslations('teams.tools.ownToolPreview');

  return (
    <fieldset className="space-y-2">
      <legend className="mb-2 text-sm font-medium">{tool('params')}</legend>
      {params.map((param, index) => (
        <HttpToolParamRow
          // The rows hold no state of their own.
          key={index}
          param={param}
          onChange={(changed) => onChange(params.map((one, at) => (at === index ? changed : one)))}
          onRemove={() => onChange(params.filter((_, at) => at !== index))}
        />
      ))}
      {params.length < 20 && (
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="h-8 gap-1.5"
          onClick={() =>
            onChange([...params, { name: '', type: 'string', in: 'query', required: false }])
          }
        >
          <Plus className="size-3.5" />
          {t('addParam')}
        </Button>
      )}
    </fieldset>
  );
}
