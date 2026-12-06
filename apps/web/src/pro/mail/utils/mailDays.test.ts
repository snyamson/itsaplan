import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { dayEnd, dayOf, dayStart } from './mailDays';

describe('the days of an auto-reply', () => {
  it('starts a first day at the start of that day, and ends a last day at its end, where you are', () => {
    assert.equal(dayStart('2026-07-01'), new Date(2026, 6, 1, 0, 0, 0, 0).toISOString());
    assert.equal(dayEnd('2026-07-10'), new Date(2026, 6, 10, 23, 59, 59, 999).toISOString());
  });

  it('reads a moment back as the day it falls on, where you are', () => {
    assert.equal(dayOf(dayStart('2026-07-01')), '2026-07-01');
    assert.equal(dayOf(dayEnd('2026-12-31')), '2026-12-31');
    assert.equal(dayOf(null), '');
  });

  it('has no moment for no day, or for text that is not a day', () => {
    assert.equal(dayStart(''), null);
    assert.equal(dayEnd(''), null);
    assert.equal(dayStart('soon'), null);
    assert.equal(dayEnd('2026-13-45'), null);
  });
});
