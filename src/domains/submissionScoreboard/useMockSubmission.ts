import { useEffect, useMemo, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { formatUserApiError, isApiClientError } from '@/shared/api/errors';
import { waitMockSubmissionStatus } from './api';
import { isSubmissionPending, isSubmissionTerminal } from './status';
import type { Submission, SubmissionCreateRequest } from './types';

type CreatedMockSubmission = {
  submission: Submission;
  token?: string;
};
type CreateMockSubmission = (
  body: SubmissionCreateRequest,
) => Promise<CreatedMockSubmission>;
type MockRun = {
  attempt: number;
  created?: CreatedMockSubmission;
  error?: Error;
};
type MockFeedback = {
  message: string;
  status: 'idle' | 'loading' | 'ready' | 'error';
};

function cannotReadSubmission(error: unknown) {
  return isApiClientError(error) && [401, 403, 404].includes(error.status);
}

/** Creation acknowledges a job; only a terminal status completes judging. */
export function useMockSubmission({
  contestId,
  scope,
  enabled,
  createSubmission,
  onCreateError,
  restoredSubmission,
  getToken,
}: {
  contestId: string;
  scope: string;
  enabled: boolean;
  createSubmission: CreateMockSubmission;
  onCreateError: (error: unknown) => void;
  restoredSubmission?: Submission;
  getToken?: () => Promise<string | undefined>;
}) {
  const queryClient = useQueryClient();
  const nextAttempt = useRef(0);
  const latestAttempts = useRef(new Map<string, number>());
  const [runs, setRuns] = useState<Record<string, MockRun>>({});
  const run = runs[scope];
  const initial = run ? run.created?.submission : restoredSubmission;
  const queryKey = useMemo(
    () => [
      'mock-submission-status',
      scope,
      run?.attempt,
      initial?.submission_id,
    ],
    [scope, run?.attempt, initial?.submission_id],
  );
  const statusQuery = useQuery({
    queryKey,
    enabled:
      enabled && Boolean(initial) && isSubmissionPending(initial?.status),
    initialData: initial,
    // The app keeps previous query data by default; never borrow another job.
    placeholderData: undefined,
    queryFn: async ({ signal }) => {
      const latest = queryClient.getQueryData<Submission>(queryKey) ?? initial!;
      if (isSubmissionTerminal(latest.status)) return latest;
      const token = run?.created?.token ?? (await getToken?.());
      signal.throwIfAborted();
      return waitMockSubmissionStatus(contestId, latest.submission_id, token, {
        waitSeconds: 1,
        pollIntervalSeconds: 0.15,
        signal,
      });
    },
    retry: false,
    staleTime: 0,
    refetchOnMount: 'always',
    refetchOnWindowFocus: (query) =>
      !cannotReadSubmission(query.state.error) &&
      isSubmissionPending(query.state.data?.status),
    refetchInterval: (query) => {
      if (cannotReadSubmission(query.state.error)) return false;
      if (query.state.error) return 3_000;
      return isSubmissionPending(query.state.data?.status) ? 100 : false;
    },
    refetchIntervalInBackground: false,
  });

  useEffect(() => {
    if (!enabled) void queryClient.cancelQueries({ queryKey, exact: true });
  }, [enabled, queryClient, queryKey]);

  const mutation = useMutation({
    mutationFn: ({
      body,
      create,
    }: {
      scope: string;
      attempt: number;
      body: SubmissionCreateRequest;
      create: CreateMockSubmission;
    }) => create(body),
    onSuccess: (created, variables) => {
      void queryClient.invalidateQueries({
        queryKey: ['contest-mock-submissions', contestId],
      });
      if (latestAttempts.current.get(variables.scope) !== variables.attempt)
        return;
      setRuns((previous) => ({
        ...previous,
        [variables.scope]: { attempt: variables.attempt, created },
      }));
    },
    onError: (error, variables) => {
      if (latestAttempts.current.get(variables.scope) !== variables.attempt)
        return;
      onCreateError(error);
      setRuns((previous) => ({
        ...previous,
        [variables.scope]: { attempt: variables.attempt, error },
      }));
    },
  });

  const result = isSubmissionTerminal(initial?.status)
    ? initial!
    : (statusQuery.data ?? initial ?? null);
  const terminalNotified = useRef(new Set<string>());
  useEffect(() => {
    if (
      result &&
      isSubmissionTerminal(result.status) &&
      initial &&
      isSubmissionPending(initial.status) &&
      !terminalNotified.current.has(result.submission_id)
    ) {
      terminalNotified.current.add(result.submission_id);
      void queryClient.invalidateQueries({
        queryKey: ['contest-mock-submissions', contestId],
      });
    }
  }, [contestId, initial, queryClient, result]);
  const error = run?.error ?? statusQuery.error;
  let feedback: MockFeedback = { message: '', status: 'idle' };
  if (run || initial) {
    if (run?.error || cannotReadSubmission(error)) {
      feedback = {
        message: formatUserApiError(error, '모의채점을 처리하지 못했습니다.'),
        status: 'error',
      };
    } else if (isSubmissionTerminal(result?.status)) {
      feedback = { message: '모의채점이 완료되었습니다.', status: 'ready' };
    } else {
      feedback = {
        message: error
          ? '모의채점 결과를 확인하지 못했습니다. 다시 확인하고 있습니다.'
          : '모의채점을 실행하고 있습니다.',
        status: 'loading',
      };
    }
  }

  return {
    result,
    feedback,
    isPending: feedback.status === 'loading',
    submit(body: SubmissionCreateRequest) {
      const attempt = ++nextAttempt.current;
      latestAttempts.current.set(scope, attempt);
      setRuns((previous) => ({ ...previous, [scope]: { attempt } }));
      mutation.mutate({ scope, attempt, body, create: createSubmission });
    },
  };
}
