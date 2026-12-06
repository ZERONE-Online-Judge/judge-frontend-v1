import { useEffect, useMemo, useRef, useState } from 'react';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { isApiClientError } from '@/shared/api/errors';
import { getMockSubmission, listMockSubmissionsPage } from './api';
import { isSubmissionPending } from './status';

const sessionIdentities = new Map<string, string>();

export function mockSubmissionPrincipal(
  account?: { account_id?: string | null; email: string },
  token?: string,
) {
  if (account?.account_id) return `account:${account.account_id}`;
  if (!token) return undefined;
  // Legacy payloads have no stable account ID. An opaque identity per exact
  // credential separates sessions without placing credentials in query keys.
  if (!sessionIdentities.has(token))
    sessionIdentities.set(token, `auth-session:${sessionIdentities.size + 1}`);
  return sessionIdentities.get(token);
}

export function mockHistoryAccountRequired(error: unknown) {
  return (
    isApiClientError(error) &&
    (error.status === 401 || error.code === 'mock_history_account_required')
  );
}

function accessDenied(error: unknown) {
  return isApiClientError(error) && [401, 403, 404].includes(error.status);
}

export function useMockSubmissionHistory({
  contestId,
  problemId,
  principal,
  enabled,
  getToken,
}: {
  contestId: string;
  problemId: string;
  principal?: string;
  enabled: boolean;
  getToken: () => Promise<string | undefined>;
}) {
  const queryKey = useMemo(
    () => ['contest-mock-submissions', contestId, principal, problemId],
    [contestId, principal, problemId],
  );
  const scope = JSON.stringify(queryKey);
  const currentScope = useRef(scope);
  useEffect(() => {
    currentScope.current = scope;
  }, [scope]);
  const [paging, setPaging] = useState({ scope: '', index: 0 });
  const [selection, setSelection] = useState({ scope: '', id: '' });
  const active = enabled && Boolean(principal);
  const pageIndex = paging.scope === scope ? paging.index : 0;
  const selectedId = selection.scope === scope ? selection.id : '';
  const history = useInfiniteQuery({
    queryKey,
    enabled: active,
    initialPageParam: undefined as string | undefined,
    queryFn: async ({ pageParam, signal }) => {
      const token = await getToken();
      signal.throwIfAborted();
      return listMockSubmissionsPage(contestId, token, {
        problemId,
        cursor: pageParam,
        limit: 10,
        signal,
      });
    },
    getNextPageParam: (last) => last.page.next_cursor ?? undefined,
    placeholderData: undefined,
    staleTime: 0,
    refetchOnMount: 'always',
    refetchOnWindowFocus: (query) => !accessDenied(query.state.error),
    retry: (count, error) => !accessDenied(error) && count < 2,
    refetchInterval: (query) => {
      if (accessDenied(query.state.error)) return false;
      return query.state.data?.pages.some((page) =>
        page.data.some((row) => isSubmissionPending(row.status)),
      )
        ? 3_000
        : false;
    },
    refetchIntervalInBackground: false,
  });
  const canRead = active && !accessDenied(history.error);
  const pages = canRead ? history.data?.pages : undefined;
  const currentPage = pages?.[pageIndex];
  const source = useQuery({
    queryKey: ['contest-mock-submission-source', scope, selectedId],
    enabled: canRead && Boolean(selectedId),
    queryFn: async ({ signal }) => {
      const token = await getToken();
      signal.throwIfAborted();
      const value = await getMockSubmission(
        contestId,
        selectedId,
        token,
        signal,
      );
      if (value.submission_id !== selectedId || value.problem_id !== problemId)
        throw new Error(
          '모의채점 기록의 문제와 현재 문제가 일치하지 않습니다.',
        );
      return value;
    },
    placeholderData: undefined,
    gcTime: 0,
    staleTime: 0,
    retry: false,
  });
  const selected =
    canRead && selectedId && !accessDenied(source.error) && source.data
      ? {
          ...source.data,
          ...pages
            ?.flatMap((page) => page.data)
            .find((row) => row.submission_id === selectedId),
          source_code: source.data.source_code,
        }
      : undefined;

  return {
    history,
    source,
    selected,
    selectedId: canRead ? selectedId : '',
    rows: currentPage?.data ?? [],
    latest: pages?.[0]?.data[0],
    pageIndex,
    hasPrevious: pageIndex > 0,
    hasNext: Boolean(currentPage?.page.next_cursor),
    accountRequired: !principal || mockHistoryAccountRequired(history.error),
    select(id: string) {
      setSelection({ scope, id: id === selectedId ? '' : id });
    },
    previous() {
      setPaging({ scope, index: Math.max(0, pageIndex - 1) });
      setSelection({ scope, id: '' });
    },
    async next() {
      if (!currentPage?.page.next_cursor || history.isFetching) return;
      const data =
        pages && pageIndex + 1 < pages.length
          ? history.data
          : (await history.fetchNextPage()).data;
      if (currentScope.current !== scope) return;
      if (data && data.pages.length > pageIndex + 1) {
        setPaging({ scope, index: pageIndex + 1 });
        setSelection({ scope, id: '' });
      }
    },
  };
}
