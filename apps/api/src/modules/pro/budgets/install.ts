import { setRunRefusal } from '#modules/agents/core/run-refusal';
import { sendBudgetWarning } from './email';
import { budgetRefusal, sweepBudgets } from './enforce';

const SWEEP_MS = 5 * 60_000;

export function installBudgets(): void {
  setRunRefusal(budgetRefusal);
  setInterval(() => {
    sweepBudgets(sendBudgetWarning).catch((error) => console.error('[budgets]', error));
  }, SWEEP_MS).unref();
}
