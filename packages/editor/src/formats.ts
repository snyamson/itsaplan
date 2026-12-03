import { Mark } from '@tiptap/core';

// Markdown has none of these, so tiptap-markdown writes them as HTML, which reads back.
const htmlMark = (name: string, tag: string, excludes?: string) =>
  Mark.create({
    name,
    ...(excludes ? { excludes } : {}),
    parseHTML: () => [{ tag }],
    renderHTML: () => [tag, 0],
  });

export const Superscript = htmlMark('superscript', 'sup', 'superscript subscript');
export const Subscript = htmlMark('subscript', 'sub', 'superscript subscript');
export const Keyboard = htmlMark('kbd', 'kbd');
