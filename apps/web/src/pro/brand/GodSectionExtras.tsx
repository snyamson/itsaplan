'use client';

import GodBrandSection from './GodBrandSection';

export default function GodSectionExtras({ slug }: { slug: string }) {
  return slug === 'general' ? <GodBrandSection /> : null;
}
