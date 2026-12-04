import { beforeEach, describe, expect, it } from 'bun:test';
import { authedApi, createProject } from '#tests/helpers/app';
import { signUpTestUser } from '#tests/helpers/auth';
import { resetDb } from '#tests/helpers/db';

async function savedWith(attrs: Record<string, unknown>) {
  const owner = await signUpTestUser();
  const api = authedApi(owner.cookie);
  await createProject(api, { key: 'MKT', name: 'Marketing' });
  const project = api.projects({ projectKey: 'MKT' });
  const documentId = (await project.documents.post({})).data!.id;
  const page = project.documents({ documentId });
  const { version } = (await page.get()).data!;
  return page.patch({
    version,
    content: '',
    contentJson: { type: 'doc', content: [{ type: 'blockEmbed', attrs }] },
  });
}

describe('live blocks in a page', () => {
  beforeEach(resetDb);

  it('stores where the block is', async () => {
    const saved = await savedWith({ sourceDocumentId: 5, sourceBlockId: 'abc-1', blockId: 'b1' });

    expect(saved.status).toBe(200);
  });

  it('refuses a source that is not a page and a block', async () => {
    expect((await savedWith({ sourceDocumentId: 0, sourceBlockId: 'a' })).status).toBe(400);
    expect((await savedWith({ sourceDocumentId: 1, sourceBlockId: '"><x' })).status).toBe(400);
    expect((await savedWith({ sourceDocumentId: 1, html: '<b>' })).status).toBe(400);
  });
});
