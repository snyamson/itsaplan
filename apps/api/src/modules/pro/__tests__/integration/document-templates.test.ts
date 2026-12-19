import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import JSZip from 'jszip';
import { authedApi, createProject } from '#tests/helpers/app';
import { signUpTestUser } from '#tests/helpers/auth';
import { resetDb } from '#tests/helpers/db';
import { addProjectMember } from '#tests/helpers/members';
import { setPermissionExtensions } from '#shared/permissions';

const PAGE = {
  type: 'doc',
  content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Hi' }] }],
};

async function docx(text: string) {
  const zip = new JSZip();
  zip.file(
    '[Content_Types].xml',
    '<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>',
  );
  zip.file(
    '_rels/.rels',
    '<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>',
  );
  zip.file(
    'word/document.xml',
    `<?xml version="1.0"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>${text}</w:t></w:r></w:p></w:body></w:document>`,
  );
  return zip.generateAsync({ type: 'uint8array' });
}

async function setup() {
  const owner = await signUpTestUser({ name: 'Owner' });
  const asOwner = authedApi(owner.cookie);
  await createProject(asOwner, { key: 'MKT', name: 'Marketing' });
  const workspaceId = (await asOwner.workspaces.get()).data![0]!.id;
  const templates = asOwner.workspaces({ workspaceId })['document-templates'];
  return { asOwner, workspaceId, templates };
}

describe('document templates', () => {
  beforeEach(async () => {
    await resetDb();
    setPermissionExtensions([
      { resource: 'document_templates', after: 'documents', grants: ['read'] },
    ]);
  });
  afterEach(() => setPermissionExtensions());

  it('saves, lists, reads, renames and deletes a template', async () => {
    const { asOwner, templates } = await setup();

    const made = await templates.post({ kind: 'block', name: 'Decision', content: PAGE });
    expect(made.status).toBe(201);
    const id = made.data!.id;

    expect((await templates.get({ query: { kind: 'page' } })).data!.items).toEqual([]);
    const listed = await templates.get({ query: { kind: 'block' } });
    expect(listed.data).toMatchObject({ canChange: true, items: [{ id, name: 'Decision' }] });
    expect((await asOwner['document-templates']({ templateId: id }).get()).data).toMatchObject({
      content: PAGE,
    });
    const renamed = await asOwner['document-templates']({ templateId: id }).patch({ name: 'ADR' });
    expect(renamed.data).toMatchObject({ name: 'ADR' });

    expect((await asOwner['document-templates']({ templateId: id }).delete()).status).toBe(204);
    expect((await templates.get()).data!.items).toEqual([]);
  });

  it('refuses what is not a page', async () => {
    const { templates } = await setup();
    const res = await templates.post({ kind: 'page', name: 'Bad', content: { type: 'paragraph' } });
    expect(res.status).toBe(400);
  });

  it('lets a member read but not change, and shows nothing to outsiders', async () => {
    const { asOwner, workspaceId, templates } = await setup();
    const id = (await templates.post({ kind: 'page', name: 'Brief', content: PAGE })).data!.id;
    const member = await addProjectMember(asOwner, 'MKT');
    const outsider = authedApi((await signUpTestUser({ name: 'Out' })).cookie);

    const theirs = member.workspaces({ workspaceId })['document-templates'];
    expect((await theirs.get()).data).toMatchObject({ canChange: false, items: [{ id }] });
    expect((await theirs.post({ kind: 'page', name: 'Mine', content: PAGE })).status).toBe(403);
    expect((await member['document-templates']({ templateId: id }).delete()).status).toBe(403);
    expect((await outsider.workspaces({ workspaceId })['document-templates'].get()).status).toBe(
      404,
    );
  });

  it('makes a template from a Markdown, a Word or a refused file', async () => {
    const { templates } = await setup();

    const md = await templates.import.post(
      { file: new File(['# Plan\n\nWrite it down'], 'plan.md') },
      { query: { kind: 'page' } },
    );
    expect(md.status).toBe(201);
    expect(md.data).toMatchObject({ name: 'plan' });

    const word = await templates.import.post(
      { file: new File([(await docx('Hello Word')) as BlobPart], 'note.docx') },
      { query: { kind: 'block', name: 'From Word' } },
    );
    expect(word.status).toBe(201);

    const refused = await templates.import.post(
      { file: new File(['x'], 'sheet.xlsx') },
      { query: { kind: 'page' } },
    );
    expect(refused.status).toBe(400);
  });
});
