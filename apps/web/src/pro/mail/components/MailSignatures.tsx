import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { Skeleton } from '@/components/ui/skeleton';
import {
  useAddSignature,
  useRemoveSignature,
  useSaveSignature,
  useSignatureDefaults,
  useSignatures,
} from '../services/mailSignatures.service';
import MailSettingsSection from './MailSettingsSection';
import MailSignatureDefaults from './MailSignatureDefaults';
import MailSignatureEditor from './MailSignatureEditor';
import MailSignatureList from './MailSignatureList';

// The signatures tab: your signatures, the one that is open, and which goes where.
export default function MailSignatures() {
  const t = useTranslations('pro.mail');
  const list = useSignatures();
  const add = useAddSignature();
  const save = useSaveSignature();
  const remove = useRemoveSignature();
  const defaults = useSignatureDefaults();
  const [chosen, setChosen] = useState<string | null>(null);
  const saved = () => toast.success(t('saved'));

  if (list.isError) return <p className="text-sm text-destructive">{t('error')}</p>;
  if (!list.data) return <Skeleton className="h-64 w-full" />;
  const { signatures } = list.data;
  const open = signatures.find(({ id }) => id === chosen) ?? signatures[0];

  return (
    <>
      <MailSettingsSection title={t('signaturesTab')} hint={t('signaturesHint')}>
        <div className="space-y-4">
          <MailSignatureList
            signatures={signatures}
            openId={open?.id ?? null}
            adding={add.isPending}
            onOpen={setChosen}
            onAdd={() =>
              add.mutate(
                { name: t('newSignature'), html: '<p></p>' },
                { onSuccess: ({ id }) => setChosen(id) },
              )
            }
          />
          {open && (
            <MailSignatureEditor
              key={open.id}
              signature={open}
              saving={save.isPending}
              onSave={(name, html) =>
                save.mutate({ id: open.id, name, html }, { onSuccess: saved })
              }
              onRemove={() => {
                remove.mutate(open.id);
                setChosen(null);
              }}
            />
          )}
        </div>
      </MailSettingsSection>
      {signatures.length > 0 && (
        <MailSettingsSection title={t('signatureForNew')}>
          <MailSignatureDefaults
            list={list.data}
            onChange={(choice) => defaults.mutate(choice, { onSuccess: saved })}
          />
        </MailSettingsSection>
      )}
    </>
  );
}
