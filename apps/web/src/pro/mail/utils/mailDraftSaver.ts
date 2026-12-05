export interface MailDraftStore<Fields> {
  create: (fields: Fields) => Promise<string>;
  update: (id: string, fields: Fields) => Promise<unknown>;
  remove: (id: string) => Promise<unknown>;
}

// One draft, saved in order: a save never overtakes the one before it, and only the
// first creates.
export class MailDraftSaver<Fields> {
  id: string | null = null;
  private tail: Promise<unknown> = Promise.resolve();

  constructor(private store: MailDraftStore<Fields>) {}

  private next<T>(run: () => Promise<T>): Promise<T> {
    const result = this.tail.then(run, run);
    this.tail = result.catch(() => {});
    return result;
  }

  save(fields: Fields): Promise<string> {
    return this.next(async () => {
      if (this.id) await this.store.update(this.id, fields);
      else this.id = await this.store.create(fields);
      return this.id;
    });
  }

  discard(): Promise<void> {
    return this.next(async () => {
      const { id } = this;
      if (!id) return;
      await this.store.remove(id);
      this.id = null;
    });
  }
}
