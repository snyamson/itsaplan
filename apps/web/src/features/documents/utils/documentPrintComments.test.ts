import assert from 'node:assert/strict';
import { describe, it as test } from 'node:test';
import { JSDOM } from 'jsdom';
import type { DocumentComment } from '@/lib/api/endpoints/documents';
import { addCommentsToHtml } from './documentPrintComments';

const { window } = new JSDOM('');
Object.assign(globalThis, {
  DOMParser: window.DOMParser,
  NodeFilter: window.NodeFilter,
});

const labels = { title: 'Comments', resolved: 'Resolved', textRemoved: 'Removed' };

function comment(patch: Partial<DocumentComment>): DocumentComment {
  return {
    documentVersion: 1,
    id: 'c1',
    documentId: 1,
    parentId: null,
    authorId: 'u',
    authorName: 'Ana',
    guest: false,
    mine: false,
    body: 'Check this',
    quote: 'bold move',
    from: 1,
    to: 10,
    orphaned: false,
    resolvedAt: null,
    resolvedByName: null,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
    ...patch,
  };
}

describe('addCommentsToHtml', () => {
  test('marks the quote across inline tags and lists the thread with its reply', () => {
    const html = addCommentsToHtml(
      '<p>A <strong>bold</strong> move here</p>',
      [comment({}), comment({ id: 'r1', parentId: 'c1', body: 'Done', authorName: 'Bo' })],
      labels,
    );
    assert.ok(html.includes('<strong><mark data-document-comment="1">bold</mark></strong>'));
    assert.ok(html.includes('<mark data-document-comment="1"> move</mark><sup>[1]</sup>'));
    assert.ok(html.includes('Check this'));
    assert.ok(html.includes('Done'));
  });

  test('keeps a page without comments as it is', () => {
    assert.equal(addCommentsToHtml('<p>x</p>', [], labels), '<p>x</p>');
  });
});
