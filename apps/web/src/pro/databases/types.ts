export type FieldType =
  'text' | 'number' | 'select' | 'multi_select' | 'date' | 'checkbox' | 'url' | 'member';
export const FIELD_TYPES: FieldType[] = [
  'text',
  'number',
  'select',
  'multi_select',
  'date',
  'checkbox',
  'url',
  'member',
];
export type Option = { id: string; name: string };
export type Field = {
  id: number;
  name: string;
  type: FieldType;
  options: Option[];
  position: number;
};
export type Value = string | string[] | number | boolean;
export type Row = { id: number; values: Record<string, Value>; position: number };
export type DatabaseSummary = {
  id: number;
  name: string;
  homeDocumentId: number | null;
  isPrivate: boolean;
};
export const VIEW_TYPES = ['table', 'list', 'cards', 'kanban', 'calendar', 'chart'] as const;
export type ViewType = (typeof VIEW_TYPES)[number];
export const FILTER_OPS = ['contains', 'is', 'is_not', 'gt', 'lt', 'empty', 'not_empty'] as const;
export type FilterOp = (typeof FILTER_OPS)[number];
export type Filter = { fieldId: number; op: FilterOp; value?: string };
export type Sort = { fieldId: number; direction: 'asc' | 'desc' };
export type ViewConfig = {
  filters?: Filter[];
  sorts?: Sort[];
  groupFieldId?: number;
  dateFieldId?: number;
  valueFieldId?: number;
  chart?: 'bar' | 'line' | 'pie';
};
export type View = {
  id: number;
  name: string;
  type: ViewType;
  config: ViewConfig;
  position: number;
};

export type Database = DatabaseSummary & {
  fields: Field[];
  rows: Row[];
  views: View[];
  canEdit: boolean;
};
export type SharedDatabase = { name: string; fields: Field[]; rows: Row[]; views?: View[] };

export const PAGE_SIZE = 100;
