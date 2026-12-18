import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { formatFileSize } from './formatFileSize';

describe('formatFileSize', () => {
  it('writes bytes, kilobytes and larger units', () => {
    assert.equal(formatFileSize(0), '0 B');
    assert.equal(formatFileSize(1023), '1023 B');
    assert.equal(formatFileSize(1024), '1 KB');
    assert.equal(formatFileSize(1536), '1.5 KB');
    assert.equal(formatFileSize(12 * 1024), '12 KB');
    assert.equal(formatFileSize(1.4 * 1024 * 1024), '1.4 MB');
    assert.equal(formatFileSize(3 * 1024 ** 3), '3 GB');
    assert.equal(formatFileSize(2 ** 40), '1 TB');
  });
});
