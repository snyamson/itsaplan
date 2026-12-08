import { Elysia, t } from 'elysia';
import { authContext } from '#shared/auth-context';
import { guards } from '#shared/guards';
import { noContent } from '#shared/http';
import { errors } from '#shared/responses';
import { workspaceParams } from '#modules/workspaces/model';
import {
  BudgetIdResponse,
  BudgetsResponse,
  budgetParams,
  createBudgetBody,
  updateBudgetBody,
} from './model';
import { createBudget, deleteBudget, getBudgets, updateBudget } from './service';

export const budgetRoutes = new Elysia({ name: 'budgets', detail: { tags: ['AI Agents'] } })
  .use(authContext)
  .use(guards)

  .get('/workspaces/:workspaceId/budgets', ({ standing }) => getBudgets(standing.workspaceId), {
    workspaceManager: true,
    params: workspaceParams,
    response: { 200: BudgetsResponse, ...errors(401, 404) },
    detail: {
      summary: 'List the AI budgets of a workspace',
      description:
        'Each budget with what it has spent in its current period, and what the agents of the ' +
        'workspace spent this month. Its owner and admins only.',
    },
  })

  .post(
    '/workspaces/:workspaceId/budgets',
    async ({ standing, body, set }) => {
      const created = await createBudget(standing.workspaceId, body);
      set.status = 201;
      return created;
    },
    {
      workspaceManager: true,
      params: workspaceParams,
      body: createBudgetBody,
      response: { 201: BudgetIdResponse, ...errors(400, 401, 404, 409) },
      detail: {
        summary: 'Create an AI budget',
        description:
          'A limit in US dollars per day, week or month (UTC) on the workspace, one team, one ' +
          'project or each person. Once it is spent, internal agents it covers start no new runs.',
      },
    },
  )

  .patch(
    '/workspaces/:workspaceId/budgets/:budgetId',
    ({ standing, params, body }) => updateBudget(standing.workspaceId, params.budgetId, body.limit),
    {
      workspaceManager: true,
      params: budgetParams,
      body: updateBudgetBody,
      response: { 200: BudgetIdResponse, ...errors(400, 401, 404) },
      detail: { summary: 'Change the limit of an AI budget' },
    },
  )

  .delete(
    '/workspaces/:workspaceId/budgets/:budgetId',
    async ({ standing, params }) => {
      await deleteBudget(standing.workspaceId, params.budgetId);
      return noContent();
    },
    {
      workspaceManager: true,
      params: budgetParams,
      response: { 204: t.Void(), ...errors(401, 404) },
      detail: { summary: 'Delete an AI budget' },
    },
  );
