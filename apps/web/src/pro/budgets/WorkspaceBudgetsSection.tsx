'use client';

import { useTranslations } from 'next-intl';
import SectionPageView from '@/components/common/page/SectionPageView';
import SettingsCard from '@/components/common/page/SettingsCard';
import ListSkeleton from '@/components/common/skeleton/ListSkeleton';
import BudgetFigures from './BudgetFigures';
import BudgetForm from './BudgetForm';
import BudgetRow from './BudgetRow';
import { useBudgetsQuery } from './budgets.service';

export default function WorkspaceBudgetsSection({ workspaceId }: { workspaceId: number }) {
  const t = useTranslations('sections.previews.agentBudgets');
  const tPro = useTranslations('pro.budgets');
  const { data, isError } = useBudgetsQuery(workspaceId);

  return (
    <SectionPageView title={t('title')} description={t('description')} wide>
      {!data ? (
        !isError && <ListSkeleton rows={3} rowClassName="h-16" />
      ) : (
        <div className="flex flex-col gap-10">
          <BudgetFigures data={data} />
          <section className="flex flex-col gap-4">
            <h2 className="text-base font-semibold">{t('list')}</h2>
            {data.unpricedCalls > 0 && (
              <p className="text-sm text-destructive">
                {tPro('unpriced', { count: data.unpricedCalls })}
              </p>
            )}
            {!data.emailReady && <p className="text-sm text-muted-foreground">{tPro('noEmail')}</p>}
            {data.budgets.length === 0 ? (
              <p className="text-sm text-muted-foreground">{tPro('empty')}</p>
            ) : (
              <SettingsCard>
                <ul className="divide-y divide-border/60">
                  {data.budgets.map((budget) => (
                    <BudgetRow
                      key={`${budget.id}:${budget.limit}`}
                      workspaceId={workspaceId}
                      budget={budget}
                    />
                  ))}
                </ul>
              </SettingsCard>
            )}
            <BudgetForm workspaceId={workspaceId} data={data} />
          </section>
        </div>
      )}
    </SectionPageView>
  );
}
