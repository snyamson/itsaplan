'use client';

import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import type { FormField } from './forms.service';

export default function PublicQuestion({
  field,
  value,
  onChange,
}: {
  field: FormField;
  value: string;
  onChange: (value: string) => void;
}) {
  const id = `question-${field.id}`;
  const common = { id, dir: 'auto' as const, required: field.required, value };
  if (field.type === 'checkbox') {
    return (
      <label className="flex items-center gap-2 text-sm">
        <Checkbox
          required={field.required}
          checked={value === 'true'}
          onCheckedChange={(on) => onChange(on === true ? 'true' : '')}
        />
        <span dir="auto">{field.label}</span>
      </label>
    );
  }
  return (
    <div className="space-y-2">
      <Label htmlFor={id} dir="auto">
        {field.label}
      </Label>
      {field.type === 'text' && (
        <Input {...common} maxLength={500} onChange={(event) => onChange(event.target.value)} />
      )}
      {field.type === 'long' && (
        <Textarea {...common} maxLength={5000} onChange={(event) => onChange(event.target.value)} />
      )}
      {field.type === 'choice' && (
        <Select required={field.required} value={value} onValueChange={onChange}>
          <SelectTrigger id={id} className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {field.options?.map((option) => (
              <SelectItem key={option} value={option}>
                {option}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
    </div>
  );
}
