import { Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { MailSignature } from '../services/mailSignatures.service';

export default function MailSignatureList({
  signatures,
  openId,
  adding,
  onOpen,
  onAdd,
}: {
  signatures: MailSignature[];
  openId: string | null;
  adding: boolean;
  onOpen: (id: string) => void;
  onAdd: () => void;
}) {
  const t = useTranslations('pro.mail');
  return (
    <div className="flex flex-wrap items-center gap-2">
      {signatures.map((signature) => (
        <button
          key={signature.id}
          type="button"
          data-signature
          aria-pressed={signature.id === openId}
          dir="auto"
          className={cn(
            'rounded-full border px-3 py-1 text-sm transition-colors',
            signature.id === openId ? 'bg-primary text-primary-foreground' : 'hover:bg-muted',
          )}
          onClick={() => onOpen(signature.id)}
        >
          {signature.name}
        </button>
      ))}
      <Button type="button" size="sm" variant="outline" disabled={adding} onClick={onAdd}>
        <Plus />
        {t('newSignature')}
      </Button>
    </div>
  );
}
