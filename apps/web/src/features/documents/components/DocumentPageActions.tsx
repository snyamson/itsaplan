'use client';

import { ImageIcon, Tag } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { TITLE_ACTION } from './titleAction';

export default function DocumentPageActions({
  hasCover,
  hasTags,
  onAddCover,
  onAddTag,
}: {
  hasCover: boolean;
  hasTags: boolean;
  onAddCover: () => void;
  onAddTag: () => void;
}) {
  const t = useTranslations('documents');

  return (
    <>
      {!hasTags && (
        <Button type="button" variant="ghost" size="sm" className={TITLE_ACTION} onClick={onAddTag}>
          <Tag />
          {t('tagAdd')}
        </Button>
      )}
      {!hasCover && (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className={TITLE_ACTION}
          onClick={onAddCover}
        >
          <ImageIcon />
          {t('coverAdd')}
        </Button>
      )}
    </>
  );
}
