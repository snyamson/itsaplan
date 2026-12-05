// The messages of a conversation that an action on it applies to: the ones in the folder
// it was opened from, so what you sent stays in Sent. From a search, all but drafts.
export function mailTargets<T extends { id: string; folder: string | null; draft: boolean }>(
  messages: T[],
  folder: string | null,
): string[] {
  const kept = messages.filter((message) => !message.draft);
  const inFolder = kept.filter((message) => message.folder === folder);
  return (inFolder.length ? inFolder : kept).map((message) => message.id);
}
