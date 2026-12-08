'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import HttpToolParams from './HttpToolParams';
import HttpToolSelect from './HttpToolSelect';
import { METHODS, useSaveHttpTool, type HttpTool, type HttpToolInput } from './httpTools.service';

export default function HttpToolForm({
  teamId,
  tool,
  connections,
  onSaved,
  onClose,
}: {
  teamId: number;
  tool: HttpTool | null;
  connections: { id: number; label: string }[];
  onSaved: (id: number) => void;
  onClose: () => void;
}) {
  const t = useTranslations('pro.httpTools');
  const field = useTranslations('teams.tools.ownToolPreview');
  const common = useTranslations('common');
  const save = useSaveHttpTool(teamId, tool?.id ?? null);
  const [form, setForm] = useState<HttpToolInput>(
    tool ?? {
      credentialId: connections[0].id,
      title: '',
      description: '',
      method: 'GET',
      path: '/',
      params: [],
    },
  );
  const set = (patch: Partial<HttpToolInput>) => setForm((current) => ({ ...current, ...patch }));

  return (
    <form
      className="space-y-4 p-1"
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate(form, {
          onSuccess: (saved) => {
            toast.success(t('saved'));
            onSaved(saved.id);
          },
        });
      }}
    >
      <div className="space-y-1.5">
        <Label htmlFor="http-tool-title">{field('title')}</Label>
        <Input
          id="http-tool-title"
          required
          dir="auto"
          maxLength={80}
          placeholder={field('titleValue')}
          value={form.title}
          onChange={(e) => set({ title: e.target.value })}
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="http-tool-description">{t('description')}</Label>
        <Textarea
          id="http-tool-description"
          required
          dir="auto"
          maxLength={1000}
          placeholder={t('descriptionHint')}
          value={form.description}
          onChange={(e) => set({ description: e.target.value })}
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="http-tool-connection">{field('connection')}</Label>
        <HttpToolSelect
          id="http-tool-connection"
          label={field('connection')}
          value={String(form.credentialId)}
          onChange={(id) => set({ credentialId: Number(id) })}
          options={connections.map((one) => ({ value: String(one.id), label: one.label }))}
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="http-tool-path">{field('path')}</Label>
        <div className="flex gap-2" dir="ltr">
          <HttpToolSelect
            className="w-28"
            label={t('method')}
            value={form.method}
            onChange={(method) => set({ method: method as HttpToolInput['method'] })}
            options={METHODS.map((value) => ({ value, label: value }))}
          />
          <Input
            id="http-tool-path"
            required
            maxLength={500}
            className="flex-1 font-mono"
            placeholder="/posts/{id}"
            value={form.path}
            onChange={(e) => set({ path: e.target.value })}
          />
        </div>
        <p className="text-xs text-muted-foreground">{t('pathHint', { example: '{id}' })}</p>
      </div>
      <HttpToolParams params={form.params} onChange={(params) => set({ params })} />
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onClose}>
          {common('cancel')}
        </Button>
        <Button type="submit" disabled={save.isPending}>
          {common('save')}
        </Button>
      </div>
    </form>
  );
}
