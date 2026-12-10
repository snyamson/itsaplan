import type { StartupScreen } from '@/components/layout/StartupScreens';

// The request to list the company on the public showcase is left out.
export default function startupScreens(core: StartupScreen[]): StartupScreen[] {
  return core.filter((screen) => screen.id !== 'showcase');
}
