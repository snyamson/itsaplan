'use client';

import { Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import Modal from '@/components/common/overlay/Modal';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import FormFieldEditor from './FormFieldEditor';
import { MAX_FIELDS, useFormDraft } from './formDraft';
import { useSaveForm, type PublicForm } from './forms.service';

export default function FormDialog({
  projectKey,
  initial,
  onClose,
}: {
  projectKey: string;
  initial?: PublicForm;
  onClose: () => void;
}) {
  const t = useTranslations('pro.forms');
  const tCommon = useTranslations('common');
  const { draft, set, addField, valid, value } = useFormDraft(initial);
  const save = useSaveForm(projectKey);
  const done = () => {
    toast.success(t('saved'));
    onClose();
  };
  return (
    <Modal title={initial ? t('edit') : t('new')} scope={projectKey} onClose={onClose} wide>
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (valid) save.mutate({ id: initial?.id, input: value() }, { onSuccess: done });
        }}
      >
        <div className="space-y-2">
          <Label htmlFor="form-name">{tCommon('name')}</Label>
          <Input
            id="form-name"
            autoFocus
            dir="auto"
            required
            maxLength={100}
            value={draft.name}
            onChange={(event) => set({ name: event.target.value })}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="form-intro">{t('intro')}</Label>
          <Textarea
            id="form-intro"
            dir="auto"
            maxLength={2000}
            value={draft.intro}
            onChange={(event) => set({ intro: event.target.value })}
          />
          <p className="text-xs text-muted-foreground">{t('alwaysAsked')}</p>
        </div>
        {draft.fields.map((field) => (
          <FormFieldEditor
            key={field.id}
            field={field}
            onChange={(next) =>
              set({ fields: draft.fields.map((one) => (one.id === next.id ? next : one)) })
            }
            onRemove={() => set({ fields: draft.fields.filter((one) => one.id !== field.id) })}
          />
        ))}
        {draft.fields.length < MAX_FIELDS && (
          <Button type="button" variant="outline" size="sm" onClick={addField}>
            <Plus />
            {t('addQuestion')}
          </Button>
        )}
        <label className="flex items-center gap-2 text-sm">
          <Switch checked={draft.active} onCheckedChange={(active) => set({ active })} />
          {t('accepting')}
        </label>
        <div className="flex justify-end gap-2 border-t border-border/50 pt-4">
          <Button type="button" variant="ghost" onClick={onClose} disabled={save.isPending}>
            {tCommon('cancel')}
          </Button>
          <Button type="submit" disabled={!valid || save.isPending}>
            {save.isPending ? tCommon('saving') : tCommon('save')}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
