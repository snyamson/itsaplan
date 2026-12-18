'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import type { ToolEditorProps } from '@/features/teams/types/toolSource';
import Modal from '@/components/common/overlay/Modal';
import ListSkeleton from '@/components/common/skeleton/ListSkeleton';
import { useIntegrationOptionsQuery } from '@/services/integrations.service';
import { useTeamQuery } from '@/services/teams.service';
import { useWorkspaceSlug } from '@/hooks/useWorkspaceSlug';
import { teamSectionPath } from '@/utils/paths';
import HttpToolDetails from './HttpToolDetails';
import HttpToolForm from './HttpToolForm';
import { useHttpToolQuery } from './httpTools.service';

export default function HttpToolEditor({ teamId, tool, onClose, onCreated }: ToolEditorProps) {
  const t = useTranslations('pro.httpTools');
  const preview = useTranslations('teams.tools.ownToolPreview');
  const ws = useWorkspaceSlug();
  const { data: team } = useTeamQuery(teamId);
  const options = useIntegrationOptionsQuery(teamId, 'service').data;
  const saved = useHttpToolQuery(teamId, tool?.id ?? null).data;
  const connections = options
    ?.filter((one) => one.integrationKey === 'http_service')
    .map((one) => ({ id: one.id, label: one.label ?? `#${one.id}` }));
  const permissions = team?.permissions.agent_tools;
  const canSave = tool ? permissions?.edit : permissions?.create;
  const loading = !team || !connections || (!!tool && !saved);

  return (
    <Modal title={tool?.label ?? preview('heading')} scope={team?.name} onClose={onClose} wide>
      {loading ? (
        <ListSkeleton rows={4} rowClassName="h-10" />
      ) : !canSave && saved ? (
        <HttpToolDetails
          tool={saved}
          connection={connections.find((one) => one.id === saved.credentialId)?.label ?? ''}
        />
      ) : connections.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {t('noConnection')}{' '}
          <Link
            className="text-primary underline"
            href={teamSectionPath(ws, team.ref, 'integrations')}
          >
            {t('addConnection')}
          </Link>
        </p>
      ) : (
        <HttpToolForm
          teamId={teamId}
          tool={saved ?? null}
          connections={connections}
          onSaved={(id) => {
            if (!tool) onCreated?.(id);
            onClose();
          }}
          onClose={onClose}
        />
      )}
    </Modal>
  );
}
