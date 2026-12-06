'use client';

import { useEffect } from 'react';
import { EditorContent, useEditor, type Editor } from '@tiptap/react';
import Image from '@tiptap/extension-image';
import StarterKit from '@tiptap/starter-kit';

// The body of a message: formatted text with the few things a mail needs.
export default function MailEditor({
  initialHtml,
  label,
  disabled,
  onEditor,
  onChange,
}: {
  initialHtml: string;
  label: string;
  disabled: boolean;
  onEditor: (editor: Editor | null) => void;
  onChange: (html: string, text: string) => void;
}) {
  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        heading: false,
        code: false,
        codeBlock: false,
        horizontalRule: false,
        link: { openOnClick: false, autolink: true },
      }),
      // Pictures come from a web address; ones held in the page itself are not taken.
      Image.configure({ inline: true, allowBase64: false }),
    ],
    content: initialHtml,
    editable: !disabled,
    editorProps: {
      attributes: {
        'aria-label': label,
        role: 'textbox',
        'aria-multiline': 'true',
        dir: 'auto',
        class:
          'min-h-40 px-5 py-4 text-base leading-7 outline-none [&_a]:text-primary [&_a]:underline [&_img]:inline-block [&_img]:max-w-full [&_blockquote]:border-s-2 [&_blockquote]:ps-3 [&_blockquote]:text-muted-foreground [&_ol]:list-decimal [&_ol]:ps-6 [&_p]:min-h-7 [&_ul]:list-disc [&_ul]:ps-6',
      },
    },
    onUpdate: ({ editor: updated }) =>
      onChange(updated.getHTML(), updated.getText({ blockSeparator: '\n' })),
  });

  useEffect(() => {
    onEditor(editor);
    return () => onEditor(null);
  }, [editor, onEditor]);
  useEffect(() => {
    editor?.setEditable(!disabled, false);
  }, [editor, disabled]);

  return <EditorContent editor={editor} className="min-h-0 flex-1" />;
}
