'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import ConfirmDialog from '@/components/common/overlay/ConfirmDialog';
import SettingsCard from '@/components/common/page/SettingsCard';
import ListSkeleton from '@/components/common/skeleton/ListSkeleton';
import { Alert, AlertDescription } from '@/components/ui/alert';
import FormDialog from './FormDialog';
import FormRow from './FormRow';
import { useDeleteForm, useFormsQuery, type PublicForm } from './forms.service';

export default function FormsList({
  projectKey,
  creating,
  onCreated,
}: {
  projectKey: string;
  creating: boolean;
  onCreated: () => void;
}) {
  const t = useTranslations('pro.forms');
  const tCommon = useTranslations('common');
  const { data } = useFormsQuery(projectKey);
  const remove = useDeleteForm(projectKey);
  const [editing, setEditing] = useState<PublicForm | null>(null);
  const [deleting, setDeleting] = useState<PublicForm | null>(null);
  if (!data) return <ListSkeleton rows={2} rowClassName="h-16" />;
  return (
    <div className="space-y-3">
      {!data.open && (
        <Alert>
          <AlertDescription>{t('closed')}</AlertDescription>
        </Alert>
      )}
      {data.forms.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t('noForms')}</p>
      ) : (
        <SettingsCard className="divide-y divide-border/60">
          {data.forms.map((form) => (
            <FormRow
              key={form.id}
              form={form}
              onEdit={() => setEditing(form)}
              onDelete={() => setDeleting(form)}
            />
          ))}
        </SettingsCard>
      )}
      {(creating || editing) && (
        <FormDialog
          projectKey={projectKey}
          initial={editing ?? undefined}
          onClose={() => {
            setEditing(null);
            onCreated();
          }}
        />
      )}
      {deleting && (
        <ConfirmDialog
          title={deleting.name}
          confirmLabel={tCommon('delete')}
          onConfirm={async () => {
            await remove.mutateAsync(deleting.id);
            setDeleting(null);
          }}
          onClose={() => setDeleting(null)}
        >
          <p className="text-sm text-muted-foreground">{t('deleteBody')}</p>
        </ConfirmDialog>
      )}
    </div>
  );
}
