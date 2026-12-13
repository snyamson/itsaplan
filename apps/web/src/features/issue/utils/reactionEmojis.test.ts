import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { EMOJI_GROUPS } from '@/utils/emojiGroups';
import { PINNED_REACTION_EMOJIS } from './reactionEmojis';

describe('the picker set', () => {
  it('holds only single emoji the api accepts, each once', () => {
    const all = [...PINNED_REACTION_EMOJIS, ...EMOJI_GROUPS.flatMap((group) => group.emoji)];
    // The rule the api applies to a reaction.
    const single = new RegExp('^\\p{RGI_Emoji}$', 'v');
    for (const emoji of all) assert.match(emoji, single);
    const listed: string[] = EMOJI_GROUPS.flatMap((group) => [...group.emoji]);
    assert.equal(new Set(listed).size, listed.length);
    for (const emoji of PINNED_REACTION_EMOJIS) assert.ok(listed.includes(emoji));
  });
});
