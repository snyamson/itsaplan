import { Extension } from '@tiptap/core';
import Image from '@tiptap/extension-image';
import { Table, TableCell, TableHeader, TableRow } from '@tiptap/extension-table';
import { Color, FontFamily, FontSize, TextStyle } from '@tiptap/extension-text-style';
import { imageSrc } from './mailLink';

// What a signature pasted from another program keeps of how it looks: colours, sizes, fonts,
// spacing, borders and alignment. Nothing that loads a file, runs, or moves it off the page.
const ALLOWED =
  /^(color|background(-color)?|font(-family|-size|-weight|-style)?|line-height|letter-spacing|text-(align|decoration|transform)|vertical-align|(min-|max-)?(width|height)|(padding|margin)(-(top|right|bottom|left))?|border(-(top|right|bottom|left))?(-(width|style|color|radius))?|border-(collapse|spacing))$/;
const REFUSED = /url\s*\(|expression|javascript|@import|[\\<>{}]/i;

export function safeStyle(style: string | null | undefined): string | null {
  if (!style || style.length > 1000) return null;
  const kept: string[] = [];
  for (const declaration of style.split(';')) {
    const colon = declaration.indexOf(':');
    if (colon < 1) continue;
    const property = declaration.slice(0, colon).trim().toLowerCase();
    const value = declaration.slice(colon + 1).trim();
    if (!value || !ALLOWED.test(property) || REFUSED.test(value)) continue;
    kept.push(`${property}:${value}`);
  }
  return kept.length ? kept.join(';') : null;
}

// The look of a block, a picture or a link is kept as its inline style, filtered above.
const KeepStyle = Extension.create({
  name: 'keepStyle',
  addGlobalAttributes() {
    return [
      {
        types: ['paragraph', 'table', 'tableRow', 'tableCell', 'tableHeader', 'image', 'link'],
        attributes: {
          style: {
            default: null,
            parseHTML: (element: HTMLElement) => safeStyle(element.getAttribute('style')),
            renderHTML: (attributes: { style?: string | null }) =>
              attributes.style ? { style: attributes.style } : {},
          },
        },
      },
    ];
  },
});

// Pictures come from a secure web address; ones held in the page itself are not taken.
const MailImage = Image.extend({
  parseHTML() {
    return [
      {
        tag: 'img[src]',
        getAttrs: (element) =>
          imageSrc((element as HTMLElement).getAttribute('src') ?? '') ? null : false,
      },
    ];
  },
}).configure({ inline: true, allowBase64: false });

// Beyond the basics of StarterKit: what a message or a signature written elsewhere needs to
// look as it did there.
export const mailLookExtensions = [
  TextStyle,
  Color,
  FontFamily,
  FontSize,
  Table.configure({ resizable: false }),
  TableRow,
  TableHeader,
  TableCell,
  MailImage,
  KeepStyle,
];
