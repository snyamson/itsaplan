import { beforeEach, describe, expect, it } from 'bun:test';
import { SpanType } from '@mastra/core/observability';
import { authedApi, createProject, ownWorkspaceId } from '#tests/helpers/app';
import { signUpTestUser } from '#tests/helpers/auth';
import { createAgent, projectIdOf, teamOf } from '#tests/helpers/agents';
import { resetDb } from '#tests/helpers/db';
import { getStore } from '#modules/agents/core/runtime/store';

let nextId = 0;
const spanId = () => `breakdown-span-${++nextId}`;

// A trace as the exporter writes it: the run, one model call and one tool call.
async function seedRun(
  metadata: Record<string, unknown>,
  seconds: number,
  failed = false,
  startedAt = new Date(Date.now() - 3_600_000),
): Promise<void> {
  await getStore().init();
  const store = (await getStore().getStore('observability'))!;
  const traceId = spanId();
  const root = spanId();
  const span = { traceId, isEvent: false, startedAt };
  const ends = (ms: number) => new Date(startedAt.getTime() + ms);
  await store.createSpan({
    span: {
      ...span,
      spanId: root,
      name: 'agent run',
      spanType: SpanType.AGENT_RUN,
      endedAt: ends(seconds * 1000),
      ...(failed ? { error: { message: 'boom' } } : {}),
      metadata,
    },
  });
  await store.createSpan({
    span: {
      ...span,
      spanId: spanId(),
      parentSpanId: root,
      name: 'inference: 0',
      spanType: SpanType.MODEL_INFERENCE,
      endedAt: ends(500),
      attributes: {
        provider: 'openai',
        model: 'gpt-5-mini',
        usage: { inputTokens: 1_000_000, outputTokens: 0 },
      },
    },
  });
  await store.createSpan({
    span: {
      ...span,
      spanId: spanId(),
      parentSpanId: root,
      name: "tool: 'create_issue'",
      spanType: SpanType.TOOL_CALL,
      endedAt: ends(300),
      ...(failed ? { error: { message: 'refused' } } : {}),
    },
  });
  // A model that runs its own loop reports the tool as a provider tool, under its MCP name.
  await store.createSpan({
    span: {
      ...span,
      spanId: spanId(),
      parentSpanId: root,
      name: "provider_tool: 'mcp__agent__create_issue'",
      spanType: 'provider_tool_call' as SpanType,
      endedAt: ends(300),
      ...(failed ? { error: { message: 'refused' } } : {}),
    },
  });
}

async function setup() {
  const owner = await signUpTestUser({ name: 'Owner' });
  const asOwner = authedApi(owner.cookie);
  await createProject(asOwner, { key: 'MKT', name: 'Marketing' });
  const agent = await createAgent(asOwner, 'MKT', {
    name: 'Scout',
    username: 'scout',
    kind: 'internal',
  });
  const teamId = await teamOf(asOwner, 'MKT');
  const meta = {
    agentId: agent.data!.agent.id,
    teamId,
    projectId: await projectIdOf(asOwner, 'MKT'),
  };
  return { asOwner, owner, teamId, meta };
}

const breakdown = (api: ReturnType<typeof authedApi>, teamId: number) =>
  api.teams({ teamId })['agent-analytics'].breakdown;

describe('agent analytics breakdown', () => {
  beforeEach(resetDb);

  it('splits spend by person and trigger, and counts tools and run time', async () => {
    const { asOwner, owner, teamId, meta } = await setup();
    await seedRun({ ...meta, userId: owner.userId }, 2);
    await seedRun({ ...meta, runId: 999_999, trigger: 'delegation' }, 4, true);
    await seedRun(meta, 1, false, new Date(Date.now() - 40 * 86_400_000));

    const res = await breakdown(asOwner, teamId).get({ query: { days: 30 } });
    expect(res.status).toBe(200);
    const body = res.data!;
    expect(body.people).toMatchObject([{ userId: owner.userId, name: 'Owner', runs: 1 }]);
    expect(body.people[0]!.cost).toBeCloseTo(0.25, 6);
    expect(body.triggers.map((row) => [row.trigger, row.runs, row.errors]).sort()).toEqual([
      ['chat', 1, 0],
      ['delegation', 1, 1],
    ]);
    expect(body.schedules).toEqual([]);
    expect(body.tools).toEqual([{ name: 'create_issue', calls: 4, errors: 2 }]);
    expect(body.latency).toMatchObject([{ runs: 2, medianMs: 3000, p95Ms: 3900 }]);
  });

  it('adds up what each workflow used', async () => {
    const { asOwner, teamId, meta } = await setup();
    const project = asOwner.projects({ projectKey: 'MKT' });
    const flow = await project.workflows.post({
      name: 'Draft',
      steps: [{ agentId: meta.agentId, task: 'Write' }],
      status: 'active',
      trigger: 'manual',
    });
    const workflowId = flow.data!.id;
    const started = await project.workflows({ workflowId }).runs.post({});
    const detail = await project['workflow-runs']({ runId: started.data!.runId }).get();
    const runId = detail.data!.steps[0]!.agentRunId;
    await seedRun({ ...meta, runId, trigger: 'event' }, 1);

    const res = await breakdown(asOwner, teamId).get({ query: { days: 30 } });

    expect(res.data!.workflows).toMatchObject([{ workflowId, name: 'Draft', runs: 1 }]);
  });

  it('reads a workspace for its manager and refuses an outsider', async () => {
    const { asOwner, teamId, meta } = await setup();
    await seedRun({ ...meta, runId: 999_999, trigger: 'delegation' }, 1);
    const workspaceId = await ownWorkspaceId(asOwner);

    const res = await asOwner.workspaces({ workspaceId })['agent-analytics'].breakdown.get();
    expect(res.data!.triggers).toMatchObject([{ trigger: 'delegation', runs: 1 }]);

    const outsider = await signUpTestUser({ name: 'Outsider' });
    const asOutsider = authedApi(outsider.cookie);
    expect((await breakdown(asOutsider, teamId).get()).status).toBe(404);
    expect(
      (await asOutsider.workspaces({ workspaceId })['agent-analytics'].breakdown.get()).status,
    ).toBe(404);
  });
});
