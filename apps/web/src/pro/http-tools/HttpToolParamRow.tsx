'use client';

import { X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import HttpToolSelect from './HttpToolSelect';
import { PARAM_PLACES, PARAM_TYPES, type HttpParam } from './httpTools.service';

export default function HttpToolParamRow({
  param,
  onChange,
  onRemove,
}: {
  param: HttpParam;
  onChange: (param: HttpParam) => void;
  onRemove: () => void;
}) {
  const t = useTranslations('pro.httpTools');
  return (
    <div className="space-y-2 rounded-md border p-2">
      <div className="flex flex-wrap items-center gap-2">
        <Input
          required
          dir="ltr"
          pattern="[A-Za-z][A-Za-z0-9_\-]{0,63}"
          className="min-w-32 flex-1 font-mono"
          aria-label={t('paramName')}
          placeholder={t('paramName')}
          value={param.name}
          onChange={(e) => onChange({ ...param, name: e.target.value })}
        />
        <HttpToolSelect
          className="w-28"
          label={t('type')}
          value={param.type}
          onChange={(type) => onChange({ ...param, type: type as HttpParam['type'] })}
          options={PARAM_TYPES.map((value) => ({ value, label: t(`types.${value}`) }))}
        />
        <HttpToolSelect
          className="w-28"
          label={t('place')}
          value={param.in}
          onChange={(place) =>
            onChange({
              ...param,
              in: place as HttpParam['in'],
              required: place === 'path' || param.required,
            })
          }
          options={PARAM_PLACES.map((value) => ({ value, label: t(`places.${value}`) }))}
        />
        <label className="flex items-center gap-1.5 text-xs">
          <Checkbox
            checked={param.required}
            disabled={param.in === 'path'}
            onCheckedChange={(checked) => onChange({ ...param, required: checked === true })}
          />
          {t('required')}
        </label>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="size-8"
          aria-label={t('removeParam')}
          onClick={onRemove}
        >
          <X className="size-3.5" />
        </Button>
      </div>
      <Input
        dir="auto"
        maxLength={500}
        aria-label={t('paramDescription')}
        placeholder={t('paramDescription')}
        value={param.description ?? ''}
        onChange={(e) => onChange({ ...param, description: e.target.value })}
      />
    </div>
  );
}
