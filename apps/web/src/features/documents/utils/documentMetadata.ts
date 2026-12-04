export interface DocumentCover {
  url: string;
  position: number;
}

export const MAX_DOCUMENT_TAGS = 20;
export const MAX_DOCUMENT_TAG_LENGTH = 40;
const COVER_URL_PREFIX = '/protected-media/projects/';

type Metadata = Record<string, unknown>;

export function documentTags(metadata: Metadata): string[] {
  const value = metadata.tags;
  if (!Array.isArray(value)) return [];
  const unique = new Map<string, string>();
  for (const item of value) {
    if (typeof item !== 'string') continue;
    const tag = normalizeDocumentTag(item);
    if (tag && !unique.has(tag.toLowerCase())) unique.set(tag.toLowerCase(), tag);
  }
  return [...unique.values()].slice(0, MAX_DOCUMENT_TAGS);
}

export function documentCover(metadata: Metadata): DocumentCover | null {
  const value = metadata.cover;
  if (typeof value !== 'object' || value === null) return null;
  const { url, position } = value as Partial<DocumentCover>;
  if (typeof url !== 'string' || !url.startsWith(COVER_URL_PREFIX)) return null;
  return {
    url,
    position: typeof position === 'number' ? Math.min(100, Math.max(0, position)) : 50,
  };
}

export function normalizeDocumentTag(value: string): string {
  return value.trim().replace(/\s+/g, ' ').slice(0, MAX_DOCUMENT_TAG_LENGTH);
}

export function withDocumentTags(metadata: Metadata, tags: string[]): Metadata {
  const { tags: _previous, ...rest } = metadata;
  return tags.length > 0 ? { ...rest, tags } : rest;
}

export function withDocumentCover(metadata: Metadata, cover: DocumentCover | null): Metadata {
  const { cover: _previous, ...rest } = metadata;
  return cover ? { ...rest, cover } : rest;
}

export function documentIsTemplate(metadata: Metadata): boolean {
  return metadata.template === true;
}

export function withDocumentTemplate(metadata: Metadata, template: boolean): Metadata {
  const { template: _previous, ...rest } = metadata;
  return template ? { ...rest, template } : rest;
}
