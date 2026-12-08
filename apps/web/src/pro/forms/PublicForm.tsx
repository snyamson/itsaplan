'use client';

import { useState } from 'react';
import PublicFormBody from './PublicFormBody';
import PublicHeading from './PublicHeading';
import PublicSent from './PublicSent';
import PublicUnavailable from './PublicUnavailable';
import { useOpenFormQuery } from './public.service';

export default function PublicForm({ slug }: { slug: string }) {
  const { data, isError } = useOpenFormQuery(slug);
  const [token, setToken] = useState<string | null>(null);
  if (!data) return <PublicUnavailable failed={isError} />;
  return (
    <>
      <PublicHeading portal={data.portal} />
      <div className="space-y-2">
        <h1 dir="auto" className="text-xl font-semibold">
          {data.name}
        </h1>
        {data.intro && (
          <p dir="auto" className="text-sm whitespace-pre-wrap text-muted-foreground">
            {data.intro}
          </p>
        )}
      </div>
      {token ? (
        <PublicSent token={token} />
      ) : (
        <PublicFormBody slug={slug} fields={data.fields} onSent={setToken} />
      )}
    </>
  );
}
