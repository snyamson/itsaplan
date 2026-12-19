import { t } from 'elysia';

export const packageParams = t.Object({ packageId: t.Numeric() });
export const uploadBody = t.Object({
  file: t.File({ description: 'A .ts file written with @itsaplan/tools.' }),
});
export const grantsBody = t.Object({ teamIds: t.Array(t.Number(), { maxItems: 1000 }) });
export const enableBody = t.Object({
  packageId: t.Number(),
  tool: t.String({ minLength: 1, maxLength: 60 }),
});

const toolSummary = t.Object({
  name: t.String(),
  label: t.String(),
  description: t.String(),
});

export const PackageResponse = t.Object({
  id: t.Number(),
  name: t.String(),
  tools: t.Array(toolSummary),
  teamIds: t.Array(t.Number()),
  updatedAt: t.String(),
});
export const PackageListResponse = t.Array(PackageResponse);

export const AvailableToolListResponse = t.Array(
  t.Object({
    packageId: t.Number(),
    packageName: t.String(),
    tool: toolSummary,
    // The configured tool made from it for the team, once it is enabled.
    agentToolId: t.Nullable(t.Number()),
  }),
);
export const EnabledToolResponse = t.Object({ agentToolId: t.Number() });
