import Link from 'next/link';
import { API_URL } from '@/lib/api/core/client';
import { cn } from '@/lib/utils';
import type { Heading } from './public.service';

// The portal's logo, or its name, linking to its forms.
export default function PublicHeading({ portal }: { portal: Heading }) {
  const logo = (theme: string) =>
    `${API_URL}/public/portals/${encodeURIComponent(portal.address)}/logo/${theme}`;
  return (
    <Link href={`/p/${portal.address}`} className="block w-fit text-lg font-semibold">
      {portal.logoLight || portal.logoDark ? (
        ['light', 'dark'].map((theme) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={theme}
            src={logo(theme)}
            alt={portal.name}
            className={cn('h-8 w-auto', theme === 'light' ? 'dark:hidden' : 'hidden dark:block')}
          />
        ))
      ) : (
        <span dir="auto">{portal.name}</span>
      )}
    </Link>
  );
}
