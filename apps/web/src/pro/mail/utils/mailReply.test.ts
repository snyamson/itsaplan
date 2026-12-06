import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { composeHtml, replyDraft, splitDraft } from './mailReply';

const at = (email: string, name: string | null = null) => ({ name, email });
const message = {
  id: 'm1',
  threadId: 't1',
  from: at('ama@mail.test', 'Ama'),
  replyTo: [],
  to: [at('me@mail.test'), at('kofi@mail.test')],
  cc: [at('AMA@mail.test'), at('esi@mail.test')],
  subject: 'Re: Fwd: RE: Visit',
  messageId: 'm1@mail.test',
  references: ['root@mail.test'],
  html: '<p>Hello</p><script>x</script>',
  text: 'Hello',
};

describe('replying', () => {
  it('answers the sender, with one Re: and the chain of ids', () => {
    const draft = replyDraft(message, 'reply', 'me@mail.test');
    assert.equal(draft.to, '"Ama" <ama@mail.test>');
    assert.equal(draft.cc, '');
    assert.equal(draft.subject, 'Re: Visit');
    assert.equal(draft.inReplyTo, 'm1@mail.test');
    assert.deepEqual(draft.references, ['root@mail.test', 'm1@mail.test']);
    assert.equal(draft.threadId, 't1');
    assert.equal(draft.forwardOf, undefined);
  });

  it('answers everyone once, leaving you out', () => {
    const draft = replyDraft(message, 'replyAll', 'Me@mail.test');
    assert.equal(draft.to, '"Ama" <ama@mail.test>, kofi@mail.test');
    assert.equal(draft.cc, 'esi@mail.test');
  });

  it('answers the reply address, and the recipients of your own message', () => {
    assert.equal(
      replyDraft({ ...message, replyTo: [at('list@mail.test')] }, 'reply', 'me@mail.test').to,
      'list@mail.test',
    );
    assert.equal(
      replyDraft({ ...message, from: at('me@mail.test') }, 'reply', 'me@mail.test').to,
      'kofi@mail.test',
    );
  });

  it('forwards to nobody yet, carrying the files, and quotes a cleaned body', () => {
    const draft = replyDraft(message, 'forward', 'me@mail.test');
    assert.equal(draft.to, '');
    assert.equal(draft.subject, 'Fwd: Visit');
    assert.equal(draft.forwardOf, 'm1');
    assert.equal(draft.inReplyTo, undefined);
    assert.ok(draft.quoted.includes('<p>Hello</p>'));
    assert.ok(!draft.quoted.includes('<script'));
    assert.ok(
      replyDraft({ ...message, html: null, text: 'a <b>' }, 'reply', 'x').quoted.includes(
        'a &lt;b&gt;',
      ),
    );
  });

  it('keeps what was typed apart from the quote across saves', () => {
    const html = composeHtml('Hi <there>\nbye', '<blockquote data-quote><p>old</p></blockquote>');
    assert.ok(html.startsWith('<div>Hi &lt;there&gt;<br>bye</div>'));
    assert.deepEqual(splitDraft(html), {
      quoted: '<blockquote data-quote><p>old</p></blockquote>',
    });
    assert.deepEqual(splitDraft(composeHtml('x', '')), { quoted: '' });
  });

  it('quotes a very large message as shortened text, so the draft still saves', () => {
    const draft = replyDraft(
      { ...message, html: `<p>${'x'.repeat(900_000)}</p>`, text: 'y'.repeat(300_000) },
      'reply',
      'me@mail.test',
    );
    assert.ok(draft.quoted.length < 120_000);
    assert.ok(draft.quoted.includes('yyy'));
  });

  it('leaves out the sender styles, which could hide what you write', () => {
    const draft = replyDraft(
      { ...message, html: '<style>div{display:none}</style><p>Hello</p>' },
      'reply',
      'me@mail.test',
    );
    assert.ok(!draft.quoted.includes('<style'));
    assert.ok(draft.quoted.includes('<p>Hello</p>'));
  });
});
