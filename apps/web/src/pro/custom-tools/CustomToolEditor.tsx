'use client';

import { useTranslations } from 'next-intl';
import type { ToolEditorProps } from '@/features/teams/types/toolSource';
import Modal from '@/components/common/overlay/Modal';
import ListSkeleton from '@/components/common/skeleton/ListSkeleton';
import { Button } from '@/components/ui/button';
import { useTeamQuery } from '@/services/teams.service';
import { useAvailableCustomTools, useEnableCustomTool } from './customTools.service';

// Lists the tools of the files the team is granted. A tool that is already enabled shows as
// added; the others are enabled with one click, which also turns the tool on for the agent
// that opened the panel.
export default function CustomToolEditor({ teamId, tool, onClose, onCreated }: ToolEditorProps) {
  const t = useTranslations('pro.customTools');
  const { data: team } = useTeamQuery(teamId);
  const tools = useAvailableCustomTools(teamId).data;
  const enable = useEnableCustomTool(teamId);
  const canAdd = team?.permissions.agent_tools?.create;
  const shown = tool ? tools?.filter((one) => one.agentToolId === tool.id) : tools;

  return (
    <Modal title={tool?.label ?? t('addTool')} scope={team?.name} onClose={onClose}>
      {!tools || !team ? (
        <ListSkeleton rows={3} rowClassName="h-10" />
      ) : shown?.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t('noneGranted')}</p>
      ) : (
        <ul className="divide-y">
          {shown?.map((one) => (
            <li key={`${one.packageId}:${one.tool.name}`} className="flex items-center gap-3 py-2">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{one.tool.label}</p>
                <p className="text-xs text-muted-foreground">{one.tool.description}</p>
                <p className="text-xs text-muted-foreground">{one.packageName}</p>
              </div>
              {tool ? null : one.agentToolId != null && !onCreated ? (
                <span className="text-xs text-muted-foreground">{t('added')}</span>
              ) : (
                <Button
                  type="button"
                  size="sm"
                  disabled={!canAdd || enable.isPending}
                  onClick={async () => {
                    const made = await enable.mutateAsync({
                      packageId: one.packageId,
                      tool: one.tool.name,
                    });
                    onCreated?.(made.agentToolId);
                    onClose();
                  }}
                >
                  {t('add')}
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
    </Modal>
  );
}
