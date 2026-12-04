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
export type Database = DatabaseSummary & { fields: Field[]; rows: Row[]; canEdit: boolean };
export type SharedDatabase = { name: string; fields: Field[]; rows: Row[] };

export const PAGE_SIZE = 100;
