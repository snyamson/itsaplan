export const HOME_REQUESTS_WINDOW = { page: 1, pageSize: 10 };

// The projects the home page lists, else the workspace it is in; null while neither is known.
export function homeRequestsScope(projectIds: number[] | null, workspaceId: number | undefined) {
  if (projectIds) return { projectIds };
  return workspaceId ? { workspaceId } : null;
}
