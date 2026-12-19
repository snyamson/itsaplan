import { dirname } from 'node:path';

// The `claude` binary the Claude Agent SDK bundles for this platform. The provider runs the
// same one, so signing in and running use one version.
export function claudeBinary(): string {
  const provider = Bun.resolveSync('ai-sdk-provider-claude-code', import.meta.dir);
  const sdk = Bun.resolveSync('@anthropic-ai/claude-agent-sdk', dirname(provider));
  const file = process.platform === 'win32' ? 'claude.exe' : 'claude';
  const base = `@anthropic-ai/claude-agent-sdk-${process.platform}-${process.arch}`;
  for (const name of [base, `${base}-musl`]) {
    try {
      return Bun.resolveSync(`${name}/${file}`, dirname(sdk));
    } catch {
      continue;
    }
  }
  throw new Error('The Claude Code binary is not installed for this platform');
}

// What the child gets of the api's environment: where to find programs and a home of its own,
// never a key or a URL of the api.
export function childEnv(configDir: string): Record<string, string> {
  const env: Record<string, string> = { CLAUDE_CONFIG_DIR: configDir, BROWSER: 'none' };
  for (const name of ['PATH', 'SystemRoot', 'USERPROFILE', 'HOME', 'TEMP', 'TMP', 'TMPDIR']) {
    const value = process.env[name];
    if (value) env[name] = value;
  }
  return env;
}
