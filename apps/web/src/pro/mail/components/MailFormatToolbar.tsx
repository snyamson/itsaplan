import { useState } from 'react';
import { useEditorState, type Editor } from '@tiptap/react';
import { useTranslations } from 'next-intl';
import {
  Bold,
  Eraser,
  Image as ImageIcon,
  Italic,
  Link as LinkIcon,
  List,
  ListOrdered,
  Quote,
  Strikethrough,
  Underline,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { imageSrc, linkHref } from '../utils/mailLink';
import MailFormatButton from './MailFormatButton';

// The formatting a mail needs, above the buttons that send it.
export default function MailFormatToolbar({
  editor,
  disabled,
}: {
  editor: Editor | null;
  disabled: boolean;
}) {
  const t = useTranslations('pro.mail');
  const [linking, setLinking] = useState(false);
  const [address, setAddress] = useState('');
  const [picturing, setPicturing] = useState(false);
  const [picture, setPicture] = useState('');
  const on = useEditorState({
    editor,
    selector: ({ editor: current }) => ({
      bold: !!current?.isActive('bold'),
      italic: !!current?.isActive('italic'),
      underline: !!current?.isActive('underline'),
      strike: !!current?.isActive('strike'),
      bullets: !!current?.isActive('bulletList'),
      numbers: !!current?.isActive('orderedList'),
      quote: !!current?.isActive('blockquote'),
      link: !!current?.isActive('link'),
    }),
  });
  const off = disabled || !editor;
  const run = (command: (chain: ReturnType<Editor['chain']>) => { run: () => boolean }) =>
    editor && command(editor.chain().focus()).run();
  // These boxes are plain fields, not forms: the toolbar also sits inside the signature and
  // vacation forms, and a form cannot hold a form.
  const enter = (event: React.KeyboardEvent, apply: () => void) => {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    apply();
  };
  const applyPicture = () => {
    const src = imageSrc(picture);
    if (!src) return;
    run((c) => c.setImage({ src }));
    setPicturing(false);
  };
  const applyLink = () => {
    const href = linkHref(address);
    if (!href) return;
    run((c) => c.extendMarkRange('link').setLink({ href }));
    setLinking(false);
  };
  const button = (label: string, active: boolean, onClick: () => void, icon: React.ReactNode) => (
    <MailFormatButton label={label} active={active} disabled={off} onClick={onClick}>
      {icon}
    </MailFormatButton>
  );

  return (
    <div className="space-y-2 px-3 py-1">
      <div className="flex flex-wrap items-center">
        {button(t('bold'), !!on?.bold, () => run((c) => c.toggleBold()), <Bold />)}
        {button(t('italic'), !!on?.italic, () => run((c) => c.toggleItalic()), <Italic />)}
        {button(
          t('underline'),
          !!on?.underline,
          () => run((c) => c.toggleUnderline()),
          <Underline />,
        )}
        {button(t('strike'), !!on?.strike, () => run((c) => c.toggleStrike()), <Strikethrough />)}
        {button(t('bulletList'), !!on?.bullets, () => run((c) => c.toggleBulletList()), <List />)}
        {button(
          t('numberedList'),
          !!on?.numbers,
          () => run((c) => c.toggleOrderedList()),
          <ListOrdered />,
        )}
        {button(t('quote'), !!on?.quote, () => run((c) => c.toggleBlockquote()), <Quote />)}
        {button(
          t('link'),
          !!on?.link || linking,
          () => {
            setAddress(editor?.getAttributes('link').href ?? '');
            setLinking(!linking);
          },
          <LinkIcon />,
        )}
        {button(
          t('insertImage'),
          picturing,
          () => {
            setPicture('');
            setPicturing(!picturing);
          },
          <ImageIcon />,
        )}
        {button(
          t('clearFormatting'),
          false,
          () => run((c) => c.unsetAllMarks().clearNodes()),
          <Eraser />,
        )}
      </div>
      {picturing && (
        <div className="flex flex-wrap items-center gap-2">
          <Input
            name="imageAddress"
            dir="ltr"
            className="h-8 w-72"
            aria-label={t('imageAddress')}
            placeholder={t('imageAddress')}
            value={picture}
            onChange={(event) => setPicture(event.target.value)}
            onKeyDown={(event) => enter(event, applyPicture)}
          />
          <Button type="button" size="sm" onClick={applyPicture}>
            {t('apply')}
          </Button>
        </div>
      )}
      {linking && (
        <div className="flex flex-wrap items-center gap-2">
          <Input
            name="linkAddress"
            dir="ltr"
            className="h-8 w-64"
            aria-label={t('linkAddress')}
            placeholder={t('linkAddress')}
            value={address}
            onChange={(event) => setAddress(event.target.value)}
            onKeyDown={(event) => enter(event, applyLink)}
          />
          <Button type="button" size="sm" onClick={applyLink}>
            {t('apply')}
          </Button>
          {on?.link && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => {
                run((c) => c.extendMarkRange('link').unsetLink());
                setLinking(false);
              }}
            >
              {t('removeLink')}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
