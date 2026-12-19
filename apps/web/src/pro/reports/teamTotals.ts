import type { ComparedProject } from './compare.service';

export type TeamTotal = Omit<ComparedProject, 'projectId' | 'ref' | 'key' | 'name'> & {
  projects: number;
};

// The figures of each team: those of its projects added up, in the order the teams come.
export function teamTotals(projects: ComparedProject[]): TeamTotal[] {
  const teams = new Map<number, TeamTotal>();
  for (const { projectId: _id, ref: _ref, key: _key, name: _name, ...figures } of projects) {
    const total = teams.get(figures.teamId);
    if (!total) {
      teams.set(figures.teamId, { ...figures, projects: 1 });
      continue;
    }
    total.projects += 1;
    total.open += figures.open;
    total.inProgress += figures.inProgress;
    total.overdue += figures.overdue;
    total.created += figures.created;
    total.closed += figures.closed;
  }
  return [...teams.values()];
}
