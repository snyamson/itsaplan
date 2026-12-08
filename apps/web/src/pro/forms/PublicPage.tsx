'use client';

import { notFound } from 'next/navigation';
import PublicShareFrame from '@/components/common/page/PublicShareFrame';
import PublicForm from './PublicForm';
import PublicPortal from './PublicPortal';
import PublicThread from './PublicThread';

// /p/forms/<slug>, /p/requests/<token> and /p/<portal address>.
export default function PublicPage({ path }: { path: string[] }) {
  const [first, second, ...rest] = path;
  if (!first || rest.length > 0) return notFound();
  let page;
  if (first === 'forms' && second) page = <PublicForm slug={second} />;
  else if (first === 'requests' && second) page = <PublicThread token={second} />;
  else if (!second) page = <PublicPortal address={first} />;
  else return notFound();
  return (
    <PublicShareFrame>
      <main className="mx-auto w-full max-w-xl space-y-6 px-4 py-10">{page}</main>
    </PublicShareFrame>
  );
}
