import { useState } from 'react';
import type { FieldType, FormField, FormInput, PublicForm } from './forms.service';

export const MAX_FIELDS = 10;
export const FIELD_TYPES: FieldType[] = ['text', 'long', 'choice', 'checkbox'];

// The choices are edited as one line each.
export type DraftField = Omit<FormField, 'options'> & { choices: string };

const newId = () => Math.random().toString(36).slice(2, 10);

const choicesOf = (text: string) => [
  ...new Set(
    text
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean),
  ),
];

export function useFormDraft(initial?: PublicForm) {
  const [draft, setDraft] = useState({
    name: initial?.name ?? '',
    intro: initial?.intro ?? '',
    active: initial?.active ?? true,
    fields: (initial?.fields ?? []).map(({ options, ...field }): DraftField => ({
      ...field,
      choices: options?.join('\n') ?? '',
    })),
  });
  const set = (patch: Partial<typeof draft>) => setDraft((current) => ({ ...current, ...patch }));
  const addField = () =>
    set({
      fields: [
        ...draft.fields,
        { id: newId(), label: '', type: 'text', required: false, choices: '' },
      ],
    });
  const valid =
    draft.name.trim() !== '' &&
    draft.fields.every(
      (field) =>
        field.label.trim() !== '' &&
        (field.type !== 'choice' || choicesOf(field.choices).length > 0),
    );
  const value = (): FormInput => ({
    name: draft.name,
    intro: draft.intro,
    active: draft.active,
    fields: draft.fields.map(({ choices, ...field }) => ({
      ...field,
      label: field.label.trim(),
      ...(field.type === 'choice'
        ? {
            options: choicesOf(choices)
              .slice(0, 20)
              .map((one) => one.slice(0, 100)),
          }
        : {}),
    })),
  });
  return { draft, set, addField, valid, value };
}
