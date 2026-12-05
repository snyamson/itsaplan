import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { mailTestDom, words } from '../utils/mailTestDom';

let page: Awaited<ReturnType<typeof mailTestDom>>;
beforeEach(async () => void (page = await mailTestDom()));
afterEach(() => page.done());

const select = (name: string) => document.querySelector<HTMLSelectElement>(`[name="${name}"]`)!;
const options = (name: string) => Array.from(select(name).options, (option) => option.value);

async function render() {
  const { default: MailRuleForm } = await import('./MailRuleForm');
  page.render(
    <MailRuleForm
      folders={[{ id: 'mbx1~f~p1', name: 'Projects', role: null, unread: 0, total: 0 }]}
      priority={0}
      saving={false}
      onSave={() => {}}
      onCancel={() => {}}
    />,
  );
}

describe('MailRuleForm', () => {
  it('asks only for what the action needs', async () => {
    await render();
    assert.ok(select('folder'));
    assert.equal(document.querySelector('[name="forwardTo"]'), null);
    page.choose(select('action'), 'forward');
    assert.equal(select('folder'), null);
    assert.ok(document.querySelector('[name="forwardTo"]'));
    assert.ok(page.text().includes(words.keepCopy));
    page.choose(select('action'), 'trash');
    assert.equal(document.querySelector('[name="forwardTo"]'), null);
  });

  it('does not offer forwarding for a rule on the message text', async () => {
    await render();
    assert.ok(options('action').includes('forward'));
    page.choose(select('action'), 'forward');
    page.choose(select('field'), 'body');
    assert.ok(!options('action').includes('forward'));
    assert.equal(select('action').value, 'move');
  });
});
