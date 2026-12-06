import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { snoozeTimes } from './mailSnoozeTimes';

const at = (date: Date) =>
  `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()} ${date.getHours()}:${date.getMinutes()}`;

describe('snooze times', () => {
  it('are three hours on, tomorrow at eight, and next Monday at eight, in local time', () => {
    const now = new Date(2026, 11, 5, 14, 20); // Saturday 5 December
    const times = snoozeTimes(now);
    assert.equal(at(times.later), '2026-12-5 17:20');
    assert.equal(at(times.tomorrow), '2026-12-6 8:0');
    assert.equal(at(times.week), '2026-12-7 8:0');
  });

  it('put next week a whole week on when today is a Monday, and across a month end', () => {
    assert.equal(at(snoozeTimes(new Date(2026, 11, 7, 9, 0)).week), '2026-12-14 8:0');
    assert.equal(at(snoozeTimes(new Date(2026, 11, 31, 23, 30)).tomorrow), '2027-1-1 8:0');
  });
});
