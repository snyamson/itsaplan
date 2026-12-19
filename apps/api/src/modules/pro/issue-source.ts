import { sql } from 'drizzle-orm';
import { issue } from '@repo/db';
import { repositorySource } from '#modules/issues/sources';
import { REQUEST_SOURCE } from './forms/requests';

// Where an issue came from, as a column of a query over issue: a repository host, else the form
// an accepted request came through; null for an issue made here. The one SQL form of what
// attachIssueSources resolves for the issues it is given.
export const issueSourceSql = sql<string | null>`coalesce(${repositorySource}, (
  SELECT ${REQUEST_SOURCE}::text FROM form_request fr
   WHERE fr.issue_id = ${issue}.id AND fr.status = 'accepted' LIMIT 1))`;

// What a filter names for the issues made here.
export const NO_SOURCE = 'none';
