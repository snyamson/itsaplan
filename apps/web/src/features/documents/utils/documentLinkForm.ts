const FIELD =
  'h-8 min-w-0 flex-1 rounded-md bg-background px-2.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring';
const BUTTON =
  'h-8 shrink-0 rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground';

// The field an empty embed, video or audio block shows. `accept` returns false for an
// address the block may not hold.
export function documentLinkForm(
  labels: { field: string; add: string; invalid: string },
  accept: (value: string) => boolean,
) {
  const form = document.createElement('form');
  form.className = 'document-link-form';
  form.noValidate = true;
  const field = document.createElement('input');
  field.type = 'url';
  field.className = FIELD;
  field.placeholder = labels.field;
  field.setAttribute('aria-label', labels.field);
  const add = document.createElement('button');
  add.type = 'submit';
  add.className = BUTTON;
  add.textContent = labels.add;
  const problem = document.createElement('p');
  problem.setAttribute('role', 'alert');
  form.append(field, add, problem);
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!accept(field.value.trim())) problem.textContent = labels.invalid;
  });
  return form;
}
