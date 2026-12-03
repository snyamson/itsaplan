import type { Editor } from '@tiptap/react';
import {
  Heading1,
  Heading2,
  Heading3,
  Heading4,
  Heading5,
  Heading6,
  List,
  ListOrdered,
  Pilcrow,
  Quote,
  Repeat2,
  SquareCheck,
  SquareCode,
  type LucideIcon,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import {
  DropdownMenuItem,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
} from '@/components/ui/dropdown-menu';
import { TURN_INTO, turnDocumentBlock, type TurnInto } from '../utils/documentBlocks';

const ICONS: Record<TurnInto, LucideIcon> = {
  text: Pilcrow,
  heading1: Heading1,
  heading2: Heading2,
  heading3: Heading3,
  heading4: Heading4,
  heading5: Heading5,
  heading6: Heading6,
  bulletList: List,
  numberedList: ListOrdered,
  todoList: SquareCheck,
  quote: Quote,
  codeBlock: SquareCode,
};

export default function DocumentBlockTurnIntoMenu({
  editor,
  position,
  disabled,
}: {
  editor: Editor;
  position: number;
  disabled: boolean;
}) {
  const t = useTranslations('documents.blocks');
  const names = useTranslations('documents.toolbar');

  return (
    <DropdownMenuSub>
      <DropdownMenuSubTrigger disabled={disabled} className="gap-2">
        <Repeat2 className="size-4 text-muted-foreground" />
        {t('turnInto')}
      </DropdownMenuSubTrigger>
      <DropdownMenuSubContent className="min-w-50">
        {TURN_INTO.map((into) => {
          const Icon = ICONS[into];
          return (
            <DropdownMenuItem key={into} onSelect={() => turnDocumentBlock(editor, position, into)}>
              <Icon />
              {names(into)}
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuSubContent>
    </DropdownMenuSub>
  );
}
