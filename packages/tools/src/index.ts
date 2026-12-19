import { z } from 'zod';

// What a custom AI tool is written with. A tool file exports one tool, or an array of them, as
// its default export:
//
//   import { defineTool, z } from '@itsaplan/tools';
//   export default defineTool({
//     name: 'word_count',
//     description: 'Count the words in a text.',
//     input: z.object({ text: z.string() }),
//     run: ({ text }) => ({ words: text.split(/\s+/).filter(Boolean).length }),
//   });

export { z };

export interface ToolDefinition<Shape extends z.ZodRawShape = z.ZodRawShape> {
  // What the model calls it: letters, digits and underscores.
  name: string;
  // The name people see; the name is shown when it is left out.
  label?: string;
  description: string;
  input: z.ZodObject<Shape>;
  // The result goes to the model as JSON.
  run: (input: z.infer<z.ZodObject<Shape>>) => unknown | Promise<unknown>;
}

export function defineTool<Shape extends z.ZodRawShape>(
  definition: ToolDefinition<Shape>,
): ToolDefinition<Shape> {
  return definition;
}

export const TOOL_NAME_PATTERN = /^[a-z][a-z0-9_]{0,39}$/;

export function isToolDefinition(value: unknown): value is ToolDefinition {
  const tool = value as Partial<ToolDefinition> | null;
  return (
    typeof tool?.name === 'string' &&
    typeof tool.description === 'string' &&
    typeof tool.run === 'function' &&
    tool.input instanceof z.ZodObject
  );
}

// The tools a file's default export holds.
export function toolsOf(exported: unknown): ToolDefinition[] {
  return [exported].flat().filter(isToolDefinition);
}
