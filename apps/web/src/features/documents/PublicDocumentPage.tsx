'use client';

import { useMemo } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Link2Off } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { ApiError } from '@/lib/api/core/client';
import { getGuestLevel } from '@/lib/api/endpoints/guests';
import { getSharedDocument, getSharedDocumentIssue } from '@/lib/api/endpoints/share';
import { useLiveRefresh } from '@/hooks/useLiveRefresh';
import { revScope } from '@/utils/revScopes';
import { titlePath, useDocumentTitle } from '@/hooks/useDocumentTitle';
import { IssueRefsProvider } from '@/context/issueRefs';
import PublicShareFrame from '@/components/common/page/PublicShareFrame';
import PublicShareHeader from '@/components/common/page/PublicShareHeader';
import PublicIssueOverlay from '@/features/issue/components/public/PublicIssueOverlay';
import DocumentLoadingState from './components/DocumentLoadingState';
import DocumentShareArticle from './components/public/DocumentShareArticle';
import DocumentGuestProvider from './components/public/DocumentGuestProvider';
import DocumentGuestSync from './components/public/DocumentGuestSync';
import DocumentShareGuest from './components/public/DocumentShareGuest';
import DocumentShareTree from './components/public/DocumentShareTree';
import { parsePageParam, sharedIssueHref, sharedPageHref } from './utils/sharedLinks';

// The public read-only page for a shared document (/share/document/:token). Fetches the
// bundle by token and renders it with no session. A link that includes the subpages
// lists them beside the page, and opening one reads it under the same token. The open
// subpage is in `?page`, so it survives a reload and can be linked to. With linked issues
// shown, an issue the page names opens over it, read under the same token (`?issue`).
export default function PublicDocumentPage({ token }: { token: string }) {
  return (
    <DocumentGuestSync token={token}>
      <SharedPage token={token} />
    </DocumentGuestSync>
  );
}

function SharedPage({ token }: { token: string }) {
  const t = useTranslations('documents');
  const router = useRouter();
  const searchParams = useSearchParams();
  const pageId = parsePageParam(searchParams.get('page'));
  const issueId = parsePageParam(searchParams.get('issue'));
  const levelKey = ['share', 'document', token, 'level'];
  const query = useQuery({
    queryKey: ['share', 'document', token, pageId],
    queryFn: () => getSharedDocument(token, pageId ?? undefined),
    retry: false,
    placeholderData: keepPreviousData,
  });
  // What the link allows beyond reading. A failed read of it leaves the page read only.
  const levelQuery = useQuery({
    queryKey: levelKey,
    queryFn: () => getGuestLevel(token),
    retry: false,
    enabled: query.data !== undefined && !query.isError,
    staleTime: 10_000,
  });
  const level = levelQuery.data?.access;
  // A link that is stopped or has expired while the page is open answers 404.
  const stopped = levelQuery.error instanceof ApiError && levelQuery.error.status === 404;
  const shared = query.isError || stopped ? undefined : query.data;
  const rootId = shared?.pages[0].id ?? 0;
  // The link's marker moves with the level, the page text and the comments. A comment-only
  // guest has no editing session, so the page is read again for changes.
  useLiveRefresh({
    scope: shared ? revScope.guestDocument(shared.document.id) : null,
    targets: [levelKey],
    onChange: () => {
      if (level === 'comment') void query.refetch();
    },
  });
  const issueRefs = useMemo(
    () => ({
      issues: new Map((shared?.issues ?? []).map((issue) => [issue.sequence, issue])),
      href: (id: number) => sharedIssueHref(token, pageId ?? rootId, rootId, id),
    }),
    [shared?.issues, token, pageId, rootId],
  );
  useDocumentTitle(
    titlePath(shared?.space.name, shared && (shared.document.title || t('untitled'))),
  );

  if (query.isLoading) {
    return (
      <PublicShareFrame>
        <DocumentLoadingState />
      </PublicShareFrame>
    );
  }

  if (!shared) {
    return (
      <PublicShareFrame>
        <div className="flex max-w-140 flex-col items-start gap-2 px-[clamp(1rem,3vw,2.5rem)] py-18">
          <span className="mb-2 grid size-9 place-items-center rounded-lg bg-muted">
            <Link2Off className="size-4 text-muted-foreground" />
          </span>
          <h1 className="text-xl font-semibold tracking-[-0.015em]">{t('shareLinkUnavailable')}</h1>
          <p className="text-[15px] text-muted-foreground">{t('shareUnavailable')}</p>
        </div>
      </PublicShareFrame>
    );
  }

  const open = (id: number | null) => {
    router.push(sharedPageHref(token, id ?? rootId, rootId));
  };

  return (
    <PublicShareFrame>
      <div className="flex h-dvh flex-col pt-[env(safe-area-inset-top)]">
        <PublicShareHeader
          name={shared.space.name}
          ticker={shared.space.key ?? undefined}
          className="h-13 border-b-0 bg-rail py-0"
        />
        <div className="flex min-h-0 flex-1 max-[860px]:flex-col">
          {shared.pages.length > 1 && (
            <DocumentShareTree pages={shared.pages} currentId={shared.document.id} onOpen={open} />
          )}
          {level && level !== 'view' ? (
            <DocumentGuestProvider token={token} documentId={shared.document.id}>
              <DocumentShareGuest
                key={`${shared.document.id}:${level}`}
                token={token}
                shared={shared}
                level={level}
                onOpen={open}
                onOpenIssue={(id) => router.push(issueRefs.href(id))}
              />
            </DocumentGuestProvider>
          ) : (
            <main key={shared.document.id} className="min-w-0 flex-1 overflow-y-auto">
              <IssueRefsProvider
                refs={
                  issueRefs.issues.size > 0 && shared.space.key ? [`share.${shared.space.key}`] : []
                }
                shared={issueRefs}
              >
                <DocumentShareArticle
                  token={token}
                  shared={shared}
                  onOpen={open}
                  onOpenIssue={(id) => router.push(issueRefs.href(id))}
                />
              </IssueRefsProvider>
            </main>
          )}
        </div>
      </div>
      <PublicIssueOverlay
        queryKey={['share', 'document', token, 'issue']}
        load={(id) => getSharedDocumentIssue(token, id)}
        issueId={issueId}
        extended={false}
        onOpenIssue={(id) => router.push(issueRefs.href(id))}
        onClose={() => router.push(sharedPageHref(token, pageId ?? rootId, rootId))}
      />
    </PublicShareFrame>
  );
}
