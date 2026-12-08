'use client';

import { useTranslations } from 'next-intl';
import { Badge } from '@/components/ui/badge';
import PublicHeading from './PublicHeading';
import PublicUnavailable from './PublicUnavailable';
import PublicWrite from './PublicWrite';
import RequestBody from './RequestBody';
import { useThreadQuery } from './public.service';

export default function PublicThread({ token }: { token: string }) {
  const t = useTranslations('pro.forms');
  const { data, isError } = useThreadQuery(token);
  if (!data) return <PublicUnavailable failed={isError} />;
  return (
    <>
      <PublicHeading portal={data.portal} />
      <div className="flex flex-wrap items-center gap-3">
        <h1 dir="auto" className="text-xl font-semibold">
          {data.subject}
        </h1>
        <Badge variant="secondary">{t(`senderStatus.${data.status}`)}</Badge>
      </div>
      <RequestBody message={data.message} answers={data.answers} messages={data.messages} />
      {data.status !== 'declined' && <PublicWrite token={token} />}
    </>
  );
}
