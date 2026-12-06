import { engineJson } from './engine';
import { sender } from './drafts';
import { requireMailbox } from './mailbox';

const ENTITIES: Record<string, string> = {
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#39;': "'",
  '&nbsp;': ' ',
};

// A reply saved in the old app may have only HTML; here replies are plain text.
function htmlToText(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|h[1-6])>/gi, '\n')
    .replace(/<[^>]*>/g, '')
    .replace(/&(?:amp|lt|gt|quot|#39|nbsp);/g, (entity) => ENTITIES[entity]!)
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export async function listTemplates(userId: string) {
  const mailbox = await requireMailbox(userId);
  const { templates } = await engineJson<{
    templates: {
      id: string;
      subject: string | null;
      htmlBody: string | null;
      textBody: string | null;
    }[];
  }>(mailbox.config, mailbox.userId, '/api/templates');
  return templates.map((template) => ({
    id: template.id,
    title: template.subject ?? '',
    text: template.textBody ?? htmlToText(template.htmlBody ?? ''),
  }));
}

export async function createTemplate(userId: string, input: { title: string; text: string }) {
  const mailbox = await requireMailbox(userId);
  const created = await engineJson<{ template: { id: string } }>(
    mailbox.config,
    mailbox.userId,
    '/api/templates',
    {
      method: 'POST',
      json: { title: input.title.trim(), text: input.text, ...(await sender(mailbox)) },
    },
  );
  return { id: created.template.id };
}

export async function deleteTemplate(userId: string, templateId: string): Promise<void> {
  const mailbox = await requireMailbox(userId);
  await engineJson(
    mailbox.config,
    mailbox.userId,
    `/api/templates/${encodeURIComponent(templateId)}`,
    { method: 'DELETE' },
  );
}
