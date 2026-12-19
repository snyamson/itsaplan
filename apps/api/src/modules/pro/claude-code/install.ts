import { setModelProviders } from '#modules/agents/core/model-provider';
import { claudeCodeProvider } from './provider';

export function installClaudeCode(): void {
  setModelProviders([claudeCodeProvider]);
}
