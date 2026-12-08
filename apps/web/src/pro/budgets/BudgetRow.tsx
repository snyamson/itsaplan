'use client';

import { useState, type FormEvent } from 'react';
import { Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { formatCost } from '@/features/agent-analytics/utils/format';
import { cn } from '@/lib/utils';
import { useDeleteBudget, useUpdateBudget, type Budget } from './budgets.service';

const BAR = { ok: 'bg-primary', near: 'bg-amber-500', spent: 'bg-destructive' };

export default function BudgetRow({
  workspaceId,
  budget,
}: {
  workspaceId: number;
  budget: Budget;
}) {
  const t = useTranslations('pro.budgets');
  const tArt = useTranslations('onboarding.art.budgets');
  const tCommon = useTranslations('common');
  const update = useUpdateBudget(workspaceId);
  const remove = useDeleteBudget(workspaceId);
  const [limit, setLimit] = useState(String(budget.limit));
  const dirty = Number(limit) > 0 && Number(limit) !== budget.limit;

  const label = {
    workspace: () => tArt('workspace'),
    person: () => tArt('person'),
    team: () => tArt('team', { name: budget.name ?? '' }),
    project: () => t('project', { name: budget.name ?? '' }),
  }[budget.scope]();
  const per = { day: 'perDay', week: 'perWeek', month: 'perMonth' } as const;
  const amounts = { spent: formatCost(budget.spent), limit: formatCost(budget.limit) };

  function save(event: FormEvent) {
    event.preventDefault();
    if (dirty) update.mutate({ id: budget.id, limit: Number(limit) });
  }

  return (
    <li className="flex flex-col gap-2 px-4 py-3">
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">{label}</p>
          <p className="text-xs text-muted-foreground">
            {tArt(per[budget.period])} ·{' '}
            {budget.scope === 'person' ? t('upTo', amounts) : tArt('spentOf', amounts)}
          </p>
        </div>
        <form onSubmit={save} className="flex items-center gap-2">
          <Input
            type="number"
            min="0.01"
            step="any"
            dir="ltr"
            className="w-24"
            aria-label={t('limit')}
            value={limit}
            onChange={(e) => setLimit(e.target.value)}
          />
          {dirty && (
            <Button type="submit" size="sm" disabled={update.isPending}>
              {tCommon('save')}
            </Button>
          )}
        </form>
        <Button
          variant="ghost"
          size="icon"
          aria-label={`${tCommon('delete')} · ${label}`}
          disabled={remove.isPending}
          onClick={() => remove.mutate(budget.id)}
        >
          <Trash2 className="size-4" />
        </Button>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-muted">
        <div
          className={cn('h-full rounded-full', BAR[budget.state])}
          style={{ width: `${Math.min(100, (budget.spent / budget.limit) * 100)}%` }}
        />
      </div>
      {budget.state !== 'ok' && (
        <p
          className={cn(
            'text-xs',
            budget.state === 'spent' ? 'text-destructive' : 'text-muted-foreground',
          )}
        >
          {budget.state === 'near'
            ? t('near')
            : budget.scope === 'person'
              ? t('overPeople', { count: budget.over })
              : t('stopped')}
        </p>
      )}
    </li>
  );
}
