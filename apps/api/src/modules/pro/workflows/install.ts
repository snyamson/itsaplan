import { setFavoriteKinds } from '#modules/favorites/extension';
import { onProjectEvent } from '#modules/webhooks/emit';
import { workflowFavorites } from './favorites';
import { onWorkflowEvent, tickWorkflows } from './triggers';

const TICK_MS = 30_000;

// Returns the call that stops workflows from starting and moving on.
export function installWorkflows(): () => void {
  setFavoriteKinds([workflowFavorites]);
  const stop = onProjectEvent(onWorkflowEvent);
  return () => {
    stop();
    setFavoriteKinds();
  };
}

// The cron starts, and the catch-up of runs whose end went unannounced.
export function startWorkflowTimer(): void {
  setInterval(() => {
    tickWorkflows().catch((error) => console.error('[workflows] tick failed:', error));
  }, TICK_MS).unref();
}
