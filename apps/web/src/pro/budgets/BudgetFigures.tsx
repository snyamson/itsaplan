'use client';

import { useTranslations } from 'next-intl';
import { formatCost } from '@/features/agent-analytics/utils/format';
import type { Budgets } from './budgets.service';

// The whole workspace this month, against its monthly budget when it has one.
export default function BudgetFigures({ data }: { data: Budgets }) {
  const t = useTranslations('sections.previews.agentBudgets');
  const tArt = useTranslations('onboarding.art.budgets');
  const limit =
    data.budgets.find((one) => one.scope === 'workspace' && one.period === 'month')?.limit ?? null;
  const figures = {
    spent: data.spentThisMonth,
    limit,
    left: limit === null ? null : Math.max(0, limit - data.spentThisMonth),
    forecast: data.forecast,
  };

  return (
    <section className="flex flex-col gap-5">
      <header className="flex flex-wrap items-baseline gap-x-3 border-b border-border pb-3">
        <h2 className="text-base font-semibold">{t('workspace')}</h2>
        <span className="text-xs text-muted-foreground">{tArt('thisMonth')}</span>
      </header>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(10rem,1fr))] gap-6">
        {(Object.keys(figures) as (keyof typeof figures)[]).map((figure) => (
          <div key={figure} className="flex flex-col gap-1">
            <span className="text-xs text-muted-foreground">{t(`figures.${figure}`)}</span>
            <span className="text-2xl font-semibold tabular-nums">
              {formatCost(figures[figure])}
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}
