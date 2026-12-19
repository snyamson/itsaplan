// Runs in a child process of the api, never in the api itself: it loads one uploaded tool
// file and either lists its tools or runs one. Arguments: `describe <file>` or `run <file>
// <tool>`, the input of a run on stdin. The answer is one line starting with RESULT_MARK, so
// what the tool itself prints cannot be taken for it.
import { toolsOf, z } from '@itsaplan/tools';

const RESULT_MARK = '__itsaplan_result__';

async function answer(value: unknown): Promise<never> {
  await Bun.write(Bun.stdout, `\n${RESULT_MARK}${JSON.stringify(value)}\n`);
  process.exit(0);
}

try {
  const [mode, file, name] = Bun.argv.slice(2);
  const tools = toolsOf((await import(file!)).default);
  if (mode === 'describe') {
    await answer({
      ok: true,
      tools: tools.map((tool) => ({
        name: tool.name,
        label: tool.label ?? tool.name,
        description: tool.description,
        inputSchema: z.toJSONSchema(tool.input),
      })),
    });
  }
  const tool =
    tools.find((one) => one.name === name) ??
    (await answer({ ok: false, error: `The file has no tool ${name}` }));
  const input = tool.input.parse(JSON.parse(await Bun.stdin.text()));
  await answer({ ok: true, result: (await tool.run(input)) ?? null });
} catch (error) {
  await answer({ ok: false, error: error instanceof Error ? error.message : String(error) });
}
