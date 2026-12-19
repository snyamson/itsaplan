'use client';

import { WorkflowIcon } from '@animateicons/react/lucide/workflow-icon';
import type { FavoriteKinds } from '@/utils/favorites';
import { settingsPath } from '@/utils/paths';
import { setWorkflowFavorite } from './workflows/overview.service';

const WORKFLOW = 'workflow';

// Workflows kept among the favorites: opened in the settings of their project.
export default function useFavoriteKinds(): FavoriteKinds {
  return {
    [WORKFLOW]: {
      Icon: WorkflowIcon,
      href: (ws, target) => settingsPath(ws, target.projectRef ?? '', 'workflows'),
      remove: (target) => setWorkflowFavorite(target.projectRef ?? '', target.id, false),
    },
  };
}
