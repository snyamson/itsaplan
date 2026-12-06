const LONG = 5;

export type ThreadItem<T> = { type: 'message'; message: T } | { type: 'group'; hidden: T[] };

// A conversation as it is read: your drafts are set apart, and when it is long the middle
// folds into one group, keeping the first message, the latest, and anything still unread.
export function arrangeThread<T extends { unread: boolean; draft: boolean }>(
  messages: T[],
): { items: ThreadItem<T>[]; drafts: T[] } {
  const drafts = messages.filter((message) => message.draft);
  const shown = messages.filter((message) => !message.draft);
  if (shown.length < LONG) {
    return { items: shown.map((message) => ({ type: 'message', message })), drafts };
  }
  const items: ThreadItem<T>[] = [];
  let run: T[] = [];
  const flush = () => {
    if (run.length > 1) items.push({ type: 'group', hidden: run });
    else run.forEach((message) => items.push({ type: 'message', message }));
    run = [];
  };
  shown.forEach((message, index) => {
    const kept = index === 0 || index === shown.length - 1 || message.unread;
    if (kept) {
      flush();
      items.push({ type: 'message', message });
    } else run.push(message);
  });
  flush();
  return { items, drafts };
}
