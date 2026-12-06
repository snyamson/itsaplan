import { useTranslations } from 'next-intl';
import { Forward, Reply, ReplyAll } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { ReplyKind } from '../utils/mailReply';

// The three ways to answer, at the end of the conversation where you stop reading.
export default function MailReplyBar({ onReply }: { onReply: (kind: ReplyKind) => void }) {
  const t = useTranslations('pro.mail');
  return (
    <div className="flex flex-wrap gap-2 pt-2">
      <Button variant="outline" className="rounded-full px-5" onClick={() => onReply('reply')}>
        <Reply aria-hidden />
        {t('reply')}
      </Button>
      <Button variant="outline" className="rounded-full px-5" onClick={() => onReply('replyAll')}>
        <ReplyAll aria-hidden />
        {t('replyAll')}
      </Button>
      <Button variant="outline" className="rounded-full px-5" onClick={() => onReply('forward')}>
        <Forward aria-hidden />
        {t('forward')}
      </Button>
    </div>
  );
}
