'use client';

import { useState, type FormEvent } from 'react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  useCreateBudget,
  type Budgets,
  type BudgetPeriod,
  type BudgetScope,
} from './budgets.service';
import BudgetSelect from './BudgetSelect';

export default function BudgetForm({ workspaceId, data }: { workspaceId: number; data: Budgets }) {
  const t = useTranslations('pro.budgets');
  const tArt = useTranslations('onboarding.art.budgets');
  const create = useCreateBudget(workspaceId);
  const [scope, setScope] = useState<BudgetScope>('workspace');
  const [target, setTarget] = useState('');
  const [period, setPeriod] = useState<BudgetPeriod>('month');
  const [limit, setLimit] = useState('');

  const targets = scope === 'team' ? data.teams : scope === 'project' ? data.projects : null;
  const ready = Number(limit) > 0 && (!targets || target !== '');

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!ready) return;
    create.mutate(
      {
        scope,
        period,
        limit: Number(limit),
        ...(scope === 'team' ? { teamId: Number(target) } : {}),
        ...(scope === 'project' ? { projectId: Number(target) } : {}),
      },
      { onSuccess: () => setLimit('') },
    );
  }

  return (
    <form onSubmit={submit} className="flex flex-wrap items-center gap-2">
      <BudgetSelect
        label={t('covers')}
        value={scope}
        onChange={(value) => {
          setScope(value as BudgetScope);
          setTarget('');
        }}
        options={[
          { value: 'workspace', label: tArt('workspace') },
          { value: 'team', label: t('team') },
          { value: 'project', label: t('projectScope') },
          { value: 'person', label: tArt('person') },
        ]}
      />
      {targets && (
        <BudgetSelect
          label={scope === 'team' ? t('team') : t('projectScope')}
          value={target}
          onChange={setTarget}
          options={targets.map((one) => ({ value: String(one.id), label: one.name }))}
        />
      )}
      <BudgetSelect
        label={t('period')}
        value={period}
        onChange={(value) => setPeriod(value as BudgetPeriod)}
        options={[
          { value: 'day', label: tArt('perDay') },
          { value: 'week', label: tArt('perWeek') },
          { value: 'month', label: tArt('perMonth') },
        ]}
      />
      <Input
        type="number"
        min="0.01"
        step="any"
        dir="ltr"
        className="w-32"
        placeholder="USD"
        aria-label={t('limit')}
        value={limit}
        onChange={(e) => setLimit(e.target.value)}
      />
      <Button type="submit" disabled={!ready || create.isPending}>
        {tArt('newBudget')}
      </Button>
    </form>
  );
}
