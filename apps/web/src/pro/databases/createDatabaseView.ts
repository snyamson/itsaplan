import { addDatabaseField, addDatabaseView, getDatabase } from './databases.service';
import type { Database, FieldType, ViewConfig, ViewType } from './types';
import { GROUPABLE } from './viewData';

export type ViewNames = {
  view: string;
  status: string;
  date: string;
  options: string[];
};

export async function createDatabaseView(
  projectKey: string,
  databaseId: number,
  type: ViewType,
  names: ViewNames,
): Promise<number> {
  let database: Database = await getDatabase(projectKey, databaseId);
  const ensure = async (
    types: string[],
    make: { name: string; type: FieldType; options?: { name: string }[] },
  ) => {
    const found = database.fields.find((field) => types.includes(field.type));
    if (found) return found.id;
    database = await addDatabaseField(projectKey, databaseId, make);
    return database.fields.at(-1)!.id;
  };
  const status = {
    name: names.status,
    type: 'select' as const,
    options: names.options.map((name) => ({ name })),
  };
  const config: ViewConfig = {};
  if (type === 'kanban') config.groupFieldId = await ensure(GROUPABLE, status);
  if (type === 'calendar') {
    config.dateFieldId = await ensure(['date'], { name: names.date, type: 'date' });
  }
  if (type === 'chart') {
    config.groupFieldId = await ensure(['select', 'multi_select', 'member'], status);
    config.chart = 'bar';
  }
  return (await addDatabaseView(projectKey, databaseId, { name: names.view, type, config })).id;
}
