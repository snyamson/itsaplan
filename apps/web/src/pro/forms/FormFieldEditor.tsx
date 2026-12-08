'use client';

import { Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { FIELD_TYPES, type DraftField } from './formDraft';
import type { FieldType } from './forms.service';

export default function FormFieldEditor({
  field,
  onChange,
  onRemove,
}: {
  field: DraftField;
  onChange: (field: DraftField) => void;
  onRemove: () => void;
}) {
  const t = useTranslations('pro.forms');
  const tCommon = useTranslations('common');
  return (
    <div className="space-y-2 rounded-md border border-border/60 p-3">
      <div className="flex gap-2">
        <Input
          aria-label={t('question')}
          placeholder={t('question')}
          dir="auto"
          maxLength={100}
          value={field.label}
          onChange={(event) => onChange({ ...field, label: event.target.value })}
        />
        <Select
          value={field.type}
          onValueChange={(type) => onChange({ ...field, type: type as FieldType })}
        >
          <SelectTrigger aria-label={t('answerType')}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {FIELD_TYPES.map((type) => (
              <SelectItem key={type} value={type}>
                {t(`types.${type}`)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          title={tCommon('delete')}
          onClick={onRemove}
        >
          <Trash2 className="size-4" />
        </Button>
      </div>
      {field.type === 'choice' && (
        <Textarea
          aria-label={t('choices')}
          placeholder={t('choices')}
          dir="auto"
          value={field.choices}
          onChange={(event) => onChange({ ...field, choices: event.target.value })}
        />
      )}
      <label className="flex items-center gap-2 text-sm">
        <Checkbox
          checked={field.required}
          onCheckedChange={(on) => onChange({ ...field, required: on === true })}
        />
        {t('required')}
      </label>
    </div>
  );
}
