import { Editor, type JSONContent } from '@tiptap/core';
import { documentEditorExtensions } from '../components/DocumentMarkdownEditor';

// Blocks written as the editor itself would save them.
export function writeBlocks(blocks: JSONContent[], format: 'markdown' | 'html') {
  const editor = new Editor({
    extensions: documentEditorExtensions({ placeholder: '', codeBlockLabel: '', tableLabel: '' }),
    content: { type: 'doc', content: blocks },
  });
  const storage = editor.storage as unknown as { markdown: { getMarkdown: () => string } };
  const written = format === 'html' ? editor.getHTML() : storage.markdown.getMarkdown();
  editor.destroy();
  return written;
}
