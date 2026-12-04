'use client';

import { useTranslations } from 'next-intl';
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
import { useDocumentQuery } from '../services/documents.service';
import { embeddableBlocks } from '../utils/blockEmbeds';

// The second step of adding a live block: which block of the chosen page.
export default function DocumentEmbedBlockDialog({
  projectKey,
  documentId,
  onPick,
  onClose,
}: {
  projectKey: string;
  documentId: number;
  onPick: (blockId: string) => void;
  onClose: () => void;
}) {
  const t = useTranslations('documents.liveBlock');
  const source = useDocumentQuery(projectKey, documentId);
  const blocks = embeddableBlocks(source.data?.contentJson);

  return (
    <CommandDialog open onOpenChange={onClose} title={t('choose')} description={t('search')}>
      <CommandInput placeholder={t('search')} />
      <CommandList>
        <CommandEmpty>{t(source.isPending ? 'loading' : 'noBlocks')}</CommandEmpty>
        <CommandGroup>
          {blocks.map((block) => (
            <CommandItem
              key={block.id}
              value={`${block.text} ${block.id}`}
              onSelect={() => onPick(block.id)}
            >
              <span
                className={block.type === 'heading' ? 'truncate font-medium' : 'truncate'}
                dir="auto"
              >
                {block.text || block.type}
              </span>
            </CommandItem>
          ))}
        </CommandGroup>
      </CommandList>
    </CommandDialog>
  );
}
