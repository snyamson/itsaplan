import type { JSONContent } from '@tiptap/core';

const BLOCK = /<div\b[^>]*\bdata-type="block-embed"[^>]*>\s*<\/div>/g;

const topBlocks = (page: unknown): JSONContent[] =>
  (page as JSONContent | null | undefined)?.content ?? [];

// The block with this id; a heading brings its section, up to the next heading as high.
export function embeddedContent(page: unknown, blockId: string): JSONContent[] | null {
  const blocks = topBlocks(page);
  const from = blocks.findIndex((block) => block.attrs?.blockId === blockId);
  if (from < 0) return null;
  const first = blocks[from]!;
  if (first.type !== 'heading') return [first];
  const level = Number(first.attrs?.level);
  const next = blocks.findIndex(
    (block, index) =>
      index > from && block.type === 'heading' && Number(block.attrs?.level) <= level,
  );
  return blocks.slice(from, next < 0 ? blocks.length : next);
}

const textOf = (node: JSONContent): string =>
  node.text ?? (node.content ?? []).map(textOf).join(' ').replace(/\s+/g, ' ').trim();

// What the picker offers: the blocks that can be pointed at and read as something.
export function embeddableBlocks(page: unknown): { id: string; type: string; text: string }[] {
  return topBlocks(page).flatMap((block) => {
    const id = block.attrs?.blockId;
    if (typeof id !== 'string' || block.type === 'blockEmbed') return [];
    const text = textOf(block).slice(0, 120);
    // An empty line offers nothing; a picture or a diagram has no text and still does.
    if (!text && block.type === 'paragraph') return [];
    return [{ id, type: block.type ?? '', text }];
  });
}

// An exported page holds no editor to read its live blocks, so each is written out as the
// content the exporter may read.
export async function inlineBlockEmbeds({
  content,
  load,
  render,
  unavailable,
}: {
  content: string;
  load: (documentId: number) => Promise<unknown>;
  render: (blocks: JSONContent[]) => string;
  unavailable: string;
}): Promise<string> {
  let result = content;
  for (const [embed] of content.matchAll(BLOCK)) {
    const documentId = Number(/data-source-document="(\d+)"/.exec(embed)?.[1]);
    const blockId = /data-source-block="([^"]+)"/.exec(embed)?.[1];
    const page = documentId ? await load(documentId) : null;
    const blocks = blockId ? embeddedContent(page, blockId) : null;
    const written = blocks ? render(blocks).replace(BLOCK, '') : unavailable;
    result = result.replace(embed, () => written);
  }
  return result;
}
