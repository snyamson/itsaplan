import { setExtraIntegrations } from '@repo/agent-tools';
import { setToolSource } from '#modules/agents/tools/extension';
import { HTTP_SERVICE } from './connection';
import { httpToolSource } from './source';

export function installHttpTools(): void {
  setExtraIntegrations([HTTP_SERVICE]);
  setToolSource(httpToolSource);
}
