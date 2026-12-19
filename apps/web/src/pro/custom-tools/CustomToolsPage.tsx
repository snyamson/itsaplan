'use client';

import { useRef } from 'react';
import { Trash2, Upload } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import GodSectionPage from '@/features/god/components/GodSectionPage';
import { useInstanceTeamsQuery } from '@/features/god/services/god.service';
import ListSkeleton from '@/components/common/skeleton/ListSkeleton';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
  useCustomToolPackages,
  useDeleteCustomTools,
  useSetCustomToolTeams,
  useUploadCustomTools,
  type CustomToolPackage,
} from './customTools.service';

function PackageCard({ pkg }: { pkg: CustomToolPackage }) {
  const t = useTranslations('pro.customTools');
  const teams = useInstanceTeamsQuery({ page: 1, pageSize: 100, search: '' }).data?.items;
  const setTeams = useSetCustomToolTeams();
  const remove = useDeleteCustomTools();
  return (
    <section className="space-y-3 rounded-lg border p-4">
      <header className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-sm font-semibold">{pkg.name}</h3>
          <ul className="mt-1 space-y-0.5 text-xs text-muted-foreground">
            {pkg.tools.map((tool) => (
              <li key={tool.name}>
                <span className="font-medium text-foreground">{tool.label}</span> {tool.description}
              </li>
            ))}
          </ul>
        </div>
        <Button
          type="button"
          size="icon"
          variant="ghost"
          aria-label={t('delete')}
          onClick={() => {
            if (window.confirm(t('confirmDelete', { name: pkg.name }))) {
              remove.mutate(pkg.id, { onError: (error) => toast.error(error.message) });
            }
          }}
        >
          <Trash2 className="size-4" />
        </Button>
      </header>
      <div>
        <p className="mb-1 text-xs font-medium">{t('teams')}</p>
        {!teams ? (
          <ListSkeleton rows={2} rowClassName="h-6" />
        ) : (
          <ul className="grid gap-1 sm:grid-cols-2">
            {teams.map((team) => (
              <li key={team.id}>
                <label className="flex items-center gap-2 text-sm">
                  <Checkbox
                    disabled={setTeams.isPending}
                    checked={pkg.teamIds.includes(team.id)}
                    onCheckedChange={(on) =>
                      setTeams.mutate(
                        {
                          id: pkg.id,
                          teamIds: on
                            ? [...pkg.teamIds, team.id]
                            : pkg.teamIds.filter((id) => id !== team.id),
                        },
                        { onError: (error) => toast.error(error.message) },
                      )
                    }
                  />
                  {team.name}
                </label>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

export default function CustomToolsPage() {
  const t = useTranslations('pro.customTools');
  const packages = useCustomToolPackages().data;
  const upload = useUploadCustomTools();
  const input = useRef<HTMLInputElement>(null);
  return (
    <GodSectionPage
      slug="custom-tools"
      actions={
        <Button type="button" size="sm" onClick={() => input.current?.click()}>
          <Upload className="size-4" />
          {t('upload')}
        </Button>
      }
    >
      <input
        ref={input}
        type="file"
        accept=".ts,.mts"
        hidden
        onChange={async (event) => {
          const file = event.target.files?.[0];
          event.target.value = '';
          if (!file) return;
          try {
            await upload.mutateAsync(file);
            toast.success(t('uploaded'));
          } catch (error) {
            toast.error(error instanceof Error ? error.message : t('uploadFailed'));
          }
        }}
      />
      <p className="mb-4 text-sm text-muted-foreground">{t('warning')}</p>
      {!packages ? (
        <ListSkeleton rows={3} rowClassName="h-20" />
      ) : packages.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t('none')}</p>
      ) : (
        <div className="space-y-3">
          {packages.map((pkg) => (
            <PackageCard key={pkg.id} pkg={pkg} />
          ))}
        </div>
      )}
    </GodSectionPage>
  );
}
