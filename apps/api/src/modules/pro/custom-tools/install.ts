import { addToolSource } from '#modules/agents/tools/extension';
import { customToolSource } from './source';

export function installCustomTools(): void {
  addToolSource(customToolSource);
}
