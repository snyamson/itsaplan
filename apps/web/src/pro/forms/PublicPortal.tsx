'use client';

import Link from 'next/link';
import PublicHeading from './PublicHeading';
import PublicUnavailable from './PublicUnavailable';
import { usePortalQuery } from './public.service';

export default function PublicPortal({ address }: { address: string }) {
  const { data, isError } = usePortalQuery(address);
  if (!data) return <PublicUnavailable failed={isError} />;
  return (
    <>
      <PublicHeading portal={{ ...data, address }} />
      <ul className="space-y-2">
        {data.forms.map((form) => (
          <li key={form.slug}>
            <Link
              href={`/p/forms/${form.slug}`}
              className="block rounded-md border border-border/60 p-4 hover:bg-muted/60"
            >
              <span dir="auto" className="block text-sm font-medium">
                {form.name}
              </span>
              {form.intro && (
                <span dir="auto" className="line-clamp-2 text-xs text-muted-foreground">
                  {form.intro}
                </span>
              )}
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
