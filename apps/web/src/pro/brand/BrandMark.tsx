'use client';

import Image from 'next/image';
import ItsAPlanMark from '@/components/brand/ItsAPlanMark';
import { cn } from '@/lib/utils';
import useBrand from './useBrand';

// The instance's logo where it has one, otherwise the app's mark.
export default function BrandMark({ className }: { className?: string }) {
  const { icon } = useBrand();
  if (!icon) return <ItsAPlanMark className={className} />;
  return (
    <Image
      src={icon}
      alt=""
      width={96}
      height={96}
      unoptimized
      className={cn('rounded-md object-contain', className)}
    />
  );
}
