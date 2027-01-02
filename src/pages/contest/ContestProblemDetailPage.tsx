import { apiRequest } from '@/shared/api/client';
import { statementVersions } from '@/domains/problemManagement/statementLanguages';
import { useStatementLanguage } from '@/domains/problemManagement/useStatementLanguage';
import type { SampleRunner } from '@zoj/problem-workspace-ui';
import { contestLanguageService } from '@/shared/lib/languageService';
import {
  ResizableProblemWorkspace,
  RuntimeErrorButton,
  resolveDraftLanguage,
  StatementNotes,
  type Notebook,
  StatementFontSizeProvider,
  WorkspaceFontSizeControl,
} from '@zoj/problem-workspace-ui';
import '@zoj/problem-workspace-ui/styles.css';
import '@zoj/problem-workspace-ui/result.css';
import ModalDialog from '@/shared/ui/ModalDialog';
import { submissionLanguageLabel } from '@/domains/submissionScoreboard/languageLabel';
import SubmissionScoreDetails from '@/components/contest/submissions/SubmissionScoreDetails';
import { sortProblemsByCode } from '@/domains/problemManagement/problemCodeOrder';
import { useEffect, useId, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  useLocation,
  useNavigate,
  useParams,
  useSearchParams,
} from 'react-router-dom';
import { PageHeading } from '@/components/common/PageLayout';
import ContestPageFrame from '@/components/contest/ContestPageFrame';
import ContestPageNavigation from '@/components/contest/ContestPageNavigation';
import ContestPageShell from '@/components/contest/ContestPageShell';
import ProblemEditorialPanel from '@/components/contest/problem/ProblemEditorialPanel';
import ProblemNavigationPills from '@/components/contest/problem/ProblemNavigationPills';
import ProblemSidebar, {
  ProblemMenuButton,
} from '@/components/contest/problem/ProblemSidebar';
import ProblemStatementPanel from '@/components/contest/problem/ProblemStatementPanel';
import ProblemSubmitPanel from '@/components/contest/problem/ProblemSubmitPanel';
import MockSubmissionHistory from '@/components/contest/problem/MockSubmissionHistory';
import Select from '@/shared/ui/Select';
import {
  canViewContestResource,
  contestAccessPhase,
  contestResourceAccess,
  contestResourceAccessMessage,
} from '@/domains/contestAdministration/logic';
import type { Contest, Division } from '@/domains/contestAdministration/types';
import {
  contestQueryKeys,
  generalSessionQueryIdentity,
  participantSessionQueryIdentity,
} from '@/domains/contestRuntime/queryKeys';
import { useContestParticipantSession } from '@/domains/contestRuntime/useContestParticipantSession';
import { tokenQueryIdentity } from '@/domains/identityAccess/queryIdentity';
import {
  getContestProblemAssets,
  getContestProblem,
  getContestProblems,
  getDivisionProblems,
} from '@/domains/problemManagement/api';
import {
  createMockSubmission,
  createSubmission,
  getSubmission,
} from '@/domains/submissionScoreboard/api';
import { isSubmissionPending } from '@/domains/submissionScoreboard/status';
import { useMockSubmission } from '@/domains/submissionScoreboard/useMockSubmission';
import {
  mockSubmissionPrincipal,
  useMockSubmissionHistory,
} from '@/domains/submissionScoreboard/useMockSubmissionHistory';
import { contestLoginPath } from '@/shared/lib/loginRedirect';
import {
  effectiveJudgeLanguages,
  submissionSourceLanguage,
  isJudgeLanguage,
  loadLastJudgeLanguage,
  saveLastJudgeLanguage,
} from '@/domains/submissionScoreboard/languagePreference';
import type { JudgeLanguage } from '@/domains/submissionScoreboard/types';
import type { Submission } from '@/domains/submissionScoreboard/types';
import {
  formatUserApiError,
  isApiClientError,
  isParticipantProblemViewRestrictedError,
  isParticipantSubmissionRestrictedError,
} from '@/shared/api/errors';
import { useFrontendUpdateBlocker } from '@/shared/hooks/useFrontendUpdateBlocker';
import { loadCodeDraft, saveCodeDraft } from '@/shared/lib/codeDraftStorage';
import { formatMemoryKb } from '@/shared/lib/formatters';
import PageNotice from '@/shared/ui/PageNotice';
import {
  problemSubmissionRestrictedMessage,
  problemViewRestrictedMessage,
} from '@/domains/teamParticipation/restrictions';
import {
  MotionProgress,
  MotionProgressText,
  ResultTransition,
} from '@/shared/ui/ProgressMotion';

type ProblemView = 'combined' | 'problem' | 'submit' | 'editorial';
type SubmitFeedbackStatus = 'idle' | 'loading' | 'ready' | 'error';
type SubmitFeedback = {
  message: string;
  status: SubmitFeedbackStatus;
};
type SubmitVariables = {
  draftKey: string;
  language: JudgeLanguage;
  sourceCode: string;
};
type MockResult = Pick<
  Submission,
  | 'submission_id'
  | 'status'
  | 'runtime_reason'
  | 'scoring_mode'
  | 'score'
  | 'max_score'
  | 'subtask_results'
  | 'progress_percent'
  | 'progress_phase'
  | 'runtime_ms'
  | 'memory_kb'
  | 'queue_position'
  | 'submitted_at'
> | null;

const emptySubmitFeedback: SubmitFeedback = { message: '', status: 'idle' };

const statusLabels: Record<string, string> = {
  waiting: '채점 대기중',
  preparing: '채점 준비중',
  judging: '채점중',
  accepted: '정답',
  wrong_answer: '오답',
  compile_error: '컴파일 에러',
  runtime_error: '런타임 에러',
  time_limit_exceeded: '시간초과',
  memory_limit_exceeded: '메모리 초과',
  output_limit_exceeded: '출력초과',
  system_error: '시스템 오류',
};

function MockJudgeResult({
  result,
}: {
  result: MockResult;
  standalone?: boolean;
}) {
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  useEffect(() => {
    if (!result || !isSubmissionPending(result.status)) return;

    const updateElapsed = () => {
      const elapsed = Math.floor(
        (Date.now() - new Date(result.submitted_at).getTime()) / 1000,
      );
      setElapsedSeconds(Math.max(0, elapsed));
    };
    updateElapsed();
    const interval = window.setInterval(updateElapsed, 1_000);
    return () => window.clearInterval(interval);
  }, [result?.status, result?.submitted_at]);

  if (!result) return null;
  const hasProgress = typeof result.progress_percent === 'number';
  const progress = hasProgress ? (result.progress_percent ?? 0) : null;
  const progressScope = `${result.submission_id}:${result.submitted_at}`;
  const queueText =
    result.status === 'waiting' && typeof result.queue_position === 'number'
      ? `큐 ${result.queue_position}번째`
      : '';
  const done = !isSubmissionPending(result.status);
  const pendingLabel =
    result.status === 'judging' && result.progress_phase === 'tle_confirmation'
      ? '시간 초과 재확인 중'
      : (statusLabels[result.status] ?? result.status);
  const pendingText =
    queueText ||
    (hasProgress ? `${progress}%` : `${pendingLabel} ${elapsedSeconds}초`);
  return (
    <div className="rounded border border-slate-200 bg-white p-4">
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm font-black text-slate-950">모의채점 결과</span>
        <ResultTransition
          as="span"
          stateKey={`${progressScope}:${result.status}:${result.progress_phase ?? ''}`}
          className={[
            'rounded-full px-3 py-1 text-xs font-black',
            done
              ? result.status === 'accepted'
                ? 'bg-emerald-100 text-emerald-700'
                : 'bg-slate-100 text-slate-700'
              : 'bg-amber-100 text-amber-700',
          ].join(' ')}
        >
          {result.status === 'runtime_error' ? (
            <RuntimeErrorButton
              reason={result.runtime_reason}
              Dialog={ModalDialog}
            />
          ) : (
            pendingLabel
          )}
        </ResultTransition>
      </div>
      <div className="mt-3">
        <SubmissionScoreDetails submission={result} />
      </div>
      <MotionProgress
        className="mt-3 h-2 bg-slate-100"
        fillClassName="bg-amber-400"
        label="모의채점 진행률"
        scope={progressScope}
        value={done ? 100 : progress}
        valueText={done ? '완료' : pendingText}
      />
      <div className="mt-3 grid grid-cols-3 gap-2 text-xs font-bold text-slate-600">
        <MotionProgressText
          text={done ? '완료' : pendingText}
          scope={progressScope}
        />
        <span>시간 {result.runtime_ms ?? '-'} ms</span>
        <span>메모리 {formatMemoryKb(result.memory_kb)}</span>
      </div>
    </div>
  );
}

function problemViewFromParam(value?: string): ProblemView {
  if (value === 'statement') return 'problem';
  if (value === 'submit') return 'submit';
  if (value === 'editorial') return 'editorial';

  return 'combined';
}

function ContestProblemDetailContent({
  contest,
  contestId,
  divisions,
  problemId,
  view,
}: {
  contest: Contest;
  contestId: string;
  divisions: Division[];
  problemId: string;
  view: ProblemView;
}) {
  const [problemListOpen, setProblemListOpen] = useState(false);
  const problemListId = useId();
  const problemListTrigger = useRef<HTMLButtonElement>(null);
  function closeProblemList() {
    setProblemListOpen(false);
    problemListTrigger.current?.focus({ preventScroll: true });
  }
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const selectedSubmissionId = searchParams.get('submissionId');
  const {
    activeParticipantSession,
    isPreview,
    ensureParticipantSession,
    generalSession,
    participantContest,
    problemRestriction,
  } = useContestParticipantSession(contestId);
  const problemAccess = contestResourceAccess(contest, 'problem');
  const editorialAccess = contestResourceAccess(contest, 'editorial');
  const accessPhase = isPreview ? 'running' : contestAccessPhase(contest);
  const hasSessionAccess = Boolean(
    participantContest || activeParticipantSession,
  );
  const problemViewRestricted = problemRestriction === 'view_and_submit';
  const submissionRestricted =
    problemViewRestricted || problemRestriction === 'submit_only';
  const canViewProblem =
    !problemViewRestricted &&
    (isPreview ||
      canViewContestResource(contest, hasSessionAccess, problemAccess));
  const shouldUseParticipantScope = hasSessionAccess && accessPhase !== 'ended';
  const shouldUseParticipantAuth =
    hasSessionAccess && accessPhase === 'ended' && canViewProblem;
  const canViewEditorial =
    canViewProblem &&
    accessPhase === 'ended' &&
    problemAccess !== 'private' &&
    canViewContestResource(contest, hasSessionAccess, editorialAccess);
  const canMockJudge =
    !submissionRestricted &&
    accessPhase === 'ended' &&
    Boolean(contest.mock_judging_enabled) &&
    problemAccess !== 'private' &&
    canViewProblem;
  const canViewMockHistory =
    accessPhase === 'ended' && canViewProblem && !isPreview;
  const canShowSubmit =
    canViewProblem &&
    !submissionRestricted &&
    (canMockJudge || accessPhase !== 'ended');
  const effectiveView =
    view === 'submit' && !canShowSubmit
      ? 'problem'
      : view === 'editorial' && !canViewEditorial
        ? 'problem'
        : view;
  const generalQueryIdentity = generalSessionQueryIdentity(generalSession);
  const participantQueryIdentity = participantSessionQueryIdentity(
    activeParticipantSession,
    participantContest,
  );
  const [lastJudgeLanguage, setLastJudgeLanguage] = useState<JudgeLanguage>(
    () => loadLastJudgeLanguage(),
  );
  const [draftLanguages, setDraftLanguages] = useState<
    Record<string, JudgeLanguage>
  >({});
  const [draftSourceCodes, setDraftSourceCodes] = useState<
    Record<string, string>
  >({});
  const [reusedMockSources, setReusedMockSources] = useState<
    Record<
      string,
      {
        language: string;
        legacy_language?: boolean;
        selectedLanguage?: JudgeLanguage;
      }
    >
  >({});
  useFrontendUpdateBlocker(Object.values(draftSourceCodes).some(Boolean));
  const [submitFeedbackByKey, setSubmitFeedbackByKey] = useState<
    Record<string, SubmitFeedback>
  >({});
  const hydratedSubmissionDraftRef = useRef<string | null>(null);

  const problemQuery = useQuery({
    enabled: canViewProblem && Boolean(problemId),
    placeholderData: undefined,
    queryKey: contestQueryKeys.problemDetail(
      contestId,
      problemId,
      generalQueryIdentity,
      shouldUseParticipantScope
        ? (activeParticipantSession?.contestId ??
            participantContest?.contest.contest_id)
        : undefined,
      participantQueryIdentity,
    ),
    queryFn: async () => {
      const session =
        shouldUseParticipantScope || shouldUseParticipantAuth
          ? await ensureParticipantSession()
          : null;

      return getContestProblem(
        contestId,
        problemId,
        session?.accessToken ?? generalSession?.accessToken,
      );
    },
  });

  const problem = canViewProblem ? problemQuery.data : undefined;
  const activeProblemId = problem?.problem_id ?? problemId;
  const problemAssetsQuery = useQuery({
    enabled: canViewProblem && Boolean(problemId) && effectiveView !== 'submit',
    queryKey: contestQueryKeys.problemAssets(
      contestId,
      problemId,
      generalQueryIdentity,
      shouldUseParticipantScope
        ? (activeParticipantSession?.contestId ??
            participantContest?.contest.contest_id)
        : undefined,
      shouldUseParticipantScope || shouldUseParticipantAuth
        ? participantQueryIdentity
        : undefined,
    ),
    queryFn: async () => {
      const session =
        shouldUseParticipantScope || shouldUseParticipantAuth
          ? await ensureParticipantSession()
          : null;

      return getContestProblemAssets(
        contestId,
        problemId,
        session?.accessToken ?? generalSession?.accessToken,
      );
    },
  });
  const problemAssets = problemAssetsQuery.data ?? [];
  const selectedDivisionId = shouldUseParticipantScope
    ? (activeParticipantSession?.division.division_id ?? '')
    : (searchParams.get('divisionId') ??
      problem?.division_id ??
      divisions[0]?.division_id ??
      '');
  const showDivisionSelectInSidebar =
    !shouldUseParticipantScope && divisions.length > 1;

  const problemsQuery = useQuery({
    enabled:
      canViewProblem &&
      effectiveView !== 'submit' &&
      (shouldUseParticipantScope || Boolean(selectedDivisionId)),
    queryKey: contestQueryKeys.problems(
      contestId,
      generalQueryIdentity,
      shouldUseParticipantScope
        ? (activeParticipantSession?.contestId ??
            participantContest?.contest.contest_id)
        : undefined,
      selectedDivisionId,
      shouldUseParticipantScope || shouldUseParticipantAuth
        ? participantQueryIdentity
        : undefined,
    ),
    queryFn: async () => {
      const session =
        shouldUseParticipantScope || shouldUseParticipantAuth
          ? await ensureParticipantSession()
          : null;
      if (session && shouldUseParticipantScope) {
        return getDivisionProblems(
          contestId,
          session.division.division_id,
          session.accessToken,
        );
      }
      if (selectedDivisionId) {
        return getDivisionProblems(
          contestId,
          selectedDivisionId,
          session?.accessToken ?? generalSession?.accessToken,
        );
      }

      return getContestProblems(
        contestId,
        session?.accessToken ?? generalSession?.accessToken,
      );
    },
  });
  const problemViewDenied =
    problemViewRestricted ||
    (accessPhase !== 'ended' &&
      [problemQuery.error, problemsQuery.error, problemAssetsQuery.error].some(
        isParticipantProblemViewRestrictedError,
      ));
  const problems = sortProblemsByCode(
    problemViewDenied ? [] : (problemsQuery.data ?? []),
  );

  function routeForProblem(nextProblemId: string, divisionId: string) {
    const search = divisionId
      ? `?divisionId=${encodeURIComponent(divisionId)}`
      : '';
    if (effectiveView === 'problem') {
      return `/contests/${contestId}/problems/${nextProblemId}/statement${search}`;
    }
    if (effectiveView === 'submit') {
      return `/contests/${contestId}/problems/${nextProblemId}/submit${search}`;
    }
    if (effectiveView === 'editorial') {
      return `/contests/${contestId}/problems/${nextProblemId}/editorial${search}`;
    }
    return `/contests/${contestId}/problems/${nextProblemId}${search}`;
  }

  function handleSidebarDivisionChange(nextDivisionId: string) {
    const currentParams = new URLSearchParams(location.search);
    currentParams.set('divisionId', nextDivisionId);
    currentParams.delete('submissionId');
    const suffix = currentParams.toString();
    navigate(`${location.pathname}${suffix ? `?${suffix}` : ''}`, {
      replace: false,
    });
  }

  useEffect(() => {
    if (
      !showDivisionSelectInSidebar ||
      !selectedDivisionId ||
      problemsQuery.isFetching ||
      problems.length === 0 ||
      problems.some((item) => item.problem_id === activeProblemId)
    ) {
      return;
    }

    navigate(routeForProblem(problems[0].problem_id, selectedDivisionId), {
      replace: true,
    });
  }, [
    activeProblemId,
    navigate,
    problems,
    problemsQuery.isFetching,
    selectedDivisionId,
    showDivisionSelectInSidebar,
  ]);

  const selectedSubmissionQuery = useQuery({
    enabled:
      canViewProblem &&
      effectiveView === 'submit' &&
      Boolean(selectedSubmissionId),
    queryKey: contestQueryKeys.submissionDetail(
      contestId,
      selectedSubmissionId,
      generalQueryIdentity,
      shouldUseParticipantScope
        ? (activeParticipantSession?.contestId ??
            participantContest?.contest.contest_id)
        : undefined,
      shouldUseParticipantScope || shouldUseParticipantAuth
        ? participantQueryIdentity
        : undefined,
    ),
    queryFn: async () => {
      const session = await ensureParticipantSession();
      if (!session?.accessToken) {
        throw new Error('제출 코드를 보려면 대회 참가 로그인이 필요합니다.');
      }

      return getSubmission(
        contestId,
        selectedSubmissionId!,
        session.accessToken,
      );
    },
  });

  const selectedSubmission = selectedSubmissionQuery.data;
  const selectedSubmissionProblemMismatch = Boolean(
    selectedSubmission &&
    problem &&
    selectedSubmission.problem_id !== problem.problem_id,
  );
  const activeDraftKey = selectedSubmissionId
    ? `submission:${selectedSubmissionId}`
    : `problem:${problemId}`;
  const activeDraftScope = `contest:${contestId}`;
  const persistedDraft = selectedSubmissionId
    ? null
    : loadCodeDraft(activeDraftScope, activeDraftKey);
  const activeSourceCode =
    draftSourceCodes[activeDraftKey] ?? persistedDraft?.sourceCode ?? '';
  const allowedLanguages = effectiveJudgeLanguages(
    contest.allowed_languages,
    problem?.allowed_languages,
  );
  const preferredLanguage = resolveDraftLanguage(
    activeSourceCode,
    draftLanguages[activeDraftKey] ?? persistedDraft?.language,
    lastJudgeLanguage,
    allowedLanguages,
    allowedLanguages[0] ?? lastJudgeLanguage,
  );
  const reusedMockSource =
    reusedMockSources[activeDraftKey] ?? persistedDraft?.reusedSource;
  const reusedSourceLanguage = reusedMockSource
    ? submissionSourceLanguage(
        reusedMockSource.language,
        reusedMockSource.selectedLanguage,
        allowedLanguages,
        lastJudgeLanguage,
      )
    : undefined;
  const viewedSourceLanguage = reusedSourceLanguage
    ? {
        ...reusedSourceLanguage,
        requiresSelection:
          reusedSourceLanguage.requiresSelection ||
          Boolean(
            reusedMockSource?.legacy_language &&
            !reusedMockSource.selectedLanguage,
          ),
      }
    : selectedSubmission
      ? submissionSourceLanguage(
          selectedSubmission.language,
          draftLanguages[activeDraftKey],
          allowedLanguages,
          lastJudgeLanguage,
        )
      : undefined;
  const activeLanguage =
    viewedSourceLanguage?.language ??
    (allowedLanguages.includes(preferredLanguage)
      ? preferredLanguage
      : (allowedLanguages[0] ?? preferredLanguage));
  const requiresLanguageSelection =
    viewedSourceLanguage?.requiresSelection ?? false;
  const mockPrincipal = mockSubmissionPrincipal(
    generalSession?.account,
    generalSession?.accessToken ?? activeParticipantSession?.accessToken,
  );
  const mockHistoryEnabled =
    canViewMockHistory &&
    !problemViewDenied &&
    (effectiveView === 'combined' ||
      effectiveView === 'submit' ||
      !canShowSubmit);
  async function getMockToken() {
    // A leftover OTP contest credential must not hide the signed-in account's
    // stable ownership. These endpoints also accept its verified SSO token.
    if (generalSession?.accessToken) return generalSession.accessToken;
    let token = activeParticipantSession?.accessToken;
    if (shouldUseParticipantAuth || problemAccess === 'participants') {
      const session = await ensureParticipantSession();
      if (!session && problemAccess === 'participants')
        throw new Error('모의채점하려면 대회 참가 로그인이 필요합니다.');
      token = session?.accessToken ?? token;
    }
    return token;
  }
  const mockHistory = useMockSubmissionHistory({
    contestId,
    problemId,
    principal: mockPrincipal,
    enabled: mockHistoryEnabled,
    getToken: getMockToken,
  });
  const mockJudge = useMockSubmission({
    contestId,
    scope: JSON.stringify([
      contestId,
      problemId,
      activeDraftKey,
      mockPrincipal ?? 'anonymous',
    ]),
    enabled: mockHistoryEnabled,
    restoredSubmission: mockHistory.latest,
    getToken: getMockToken,
    createSubmission: async (body) => {
      if (!problem) throw new Error('문제 정보를 불러오는 중입니다.');
      const token = await getMockToken();
      return {
        submission: await createMockSubmission(
          contestId,
          problem.problem_id,
          token,
          body,
        ),
        token,
      };
    },
    onCreateError: refreshProblemPolicy,
  });
  const submitFeedback = canMockJudge
    ? mockJudge.feedback
    : (submitFeedbackByKey[activeDraftKey] ?? emptySubmitFeedback);
  const mockResult = mockJudge.result;
  const isViewingSubmissionCode = Boolean(selectedSubmissionId);
  const submitPanelMessage = selectedSubmissionQuery.isError
    ? '선택한 제출 코드를 불러오지 못했습니다.'
    : selectedSubmissionProblemMismatch
      ? '선택한 제출 코드의 문제와 현재 문제 페이지가 일치하지 않습니다.'
      : requiresLanguageSelection
        ? '원본 언어는 현재 제출 언어로 사용할 수 없습니다. 코드는 보존되며, 현재 허용된 언어를 직접 선택한 뒤 새로 제출할 수 있습니다.'
        : submitFeedback.message ||
          (isViewingSubmissionCode
            ? '선택한 제출 코드입니다. 수정 후 다시 제출할 수 있습니다.'
            : '');
  const submitPanelMessageStatus: SubmitFeedbackStatus =
    selectedSubmissionQuery.isError
      ? 'error'
      : selectedSubmissionProblemMismatch
        ? 'error'
        : submitFeedback.status !== 'idle'
          ? submitFeedback.status
          : isViewingSubmissionCode
            ? 'ready'
            : 'idle';
  const canSubmitActiveDraft =
    canShowSubmit &&
    !problemViewDenied &&
    allowedLanguages.length > 0 &&
    allowedLanguages.includes(activeLanguage) &&
    !requiresLanguageSelection &&
    !selectedSubmissionQuery.isError &&
    !selectedSubmissionProblemMismatch;
  const languageServiceToken =
    shouldUseParticipantScope || shouldUseParticipantAuth
      ? (activeParticipantSession?.accessToken ?? generalSession?.accessToken)
      : generalSession?.accessToken;
  const languageService = contestLanguageService({
    editorTools: contest,
    contestId,
    problemId: activeProblemId,
    draftKey: activeDraftKey,
    profileId: activeLanguage,
    accountId:
      languageServiceToken === generalSession?.accessToken
        ? generalSession?.account.account_id
        : undefined,
    credential: languageServiceToken,
    enabled: canSubmitActiveDraft && !isPreview,
    getToken: async () => {
      if (shouldUseParticipantScope || shouldUseParticipantAuth) {
        const session = await ensureParticipantSession();
        if (session) return session.accessToken;
      }
      return generalSession?.accessToken;
    },
  });
  const [sampleLanguage] = useStatementLanguage(
    problem ? Object.keys(statementVersions(problem)) : ['ko'],
    problem?.default_statement_language || 'ko',
  );
  const notesRoot = useRef<HTMLDivElement>(null);
  const notesToken =
    generalSession?.accessToken ?? activeParticipantSession?.accessToken;
  const notesPath =
    '/contests/' +
    encodeURIComponent(contestId) +
    '/problems/' +
    encodeURIComponent(problem?.problem_id ?? '') +
    '/notes/' +
    encodeURIComponent(sampleLanguage);
  const samplePath = `/contests/${contestId}/problems/${problem?.problem_id}/sample-runs`;
  async function sampleToken() {
    return canMockJudge
      ? getMockToken()
      : (await ensureParticipantSession())?.accessToken;
  }
  const sampleRunner: SampleRunner | undefined =
    contest.sample_tests_enabled && problem
      ? {
          start: async (signal) =>
            apiRequest(samplePath, await sampleToken(), {
              method: 'POST',
              signal,
              body: JSON.stringify({
                language: activeLanguage,
                source_code: activeSourceCode,
                statement_language: sampleLanguage,
              }),
            }),
          read: async (run, signal) =>
            apiRequest(
              samplePath + '/' + encodeURIComponent(run),
              await sampleToken(),
              { signal },
            ),
          error: (error) =>
            formatUserApiError(error, '예제 테스트를 진행하지 못했습니다'),
        }
      : undefined;
  const submitPanelTitle = canMockJudge ? '모의채점' : '코드 제출';
  const submitPanelButtonLabel = canMockJudge ? '모의채점 실행' : '제출하기';

  useEffect(() => {
    if (selectedSubmissionId) return;

    const savedDraft = loadCodeDraft(activeDraftScope, activeDraftKey);
    const savedSourceCode = savedDraft?.sourceCode;
    const savedLanguage = savedDraft?.language;
    if (savedSourceCode !== undefined) {
      setDraftSourceCodes((previous) =>
        previous[activeDraftKey] === undefined
          ? { ...previous, [activeDraftKey]: savedSourceCode }
          : previous,
      );
    }
    if (savedLanguage) {
      setDraftLanguages((previous) =>
        previous[activeDraftKey] === undefined
          ? { ...previous, [activeDraftKey]: savedLanguage }
          : previous,
      );
    }
  }, [activeDraftKey, activeDraftScope, selectedSubmissionId]);

  useEffect(() => {
    if (!selectedSubmissionId || !selectedSubmission) return;
    if (typeof selectedSubmission.source_code !== 'string') return;

    const submissionSourceCode = selectedSubmission.source_code;
    const hydrationKey = [
      activeDraftScope,
      activeDraftKey,
      selectedSubmission.submission_id,
      submissionSourceCode,
    ].join(':');
    if (hydratedSubmissionDraftRef.current === hydrationKey) return;
    hydratedSubmissionDraftRef.current = hydrationKey;

    saveCodeDraft(activeDraftScope, activeDraftKey, {
      sourceCode: submissionSourceCode,
    });
    setDraftSourceCodes((previous) => ({
      ...previous,
      [activeDraftKey]: submissionSourceCode,
    }));

    const submissionLanguage = selectedSubmission.language;
    if (isJudgeLanguage(submissionLanguage)) {
      saveCodeDraft(activeDraftScope, activeDraftKey, {
        language: submissionLanguage,
      });
      setDraftLanguages((previous) => ({
        ...previous,
        [activeDraftKey]: submissionLanguage,
      }));
    }
  }, [
    activeDraftKey,
    activeDraftScope,
    selectedSubmission,
    selectedSubmissionId,
  ]);

  function handleLanguageChange(nextLanguage: JudgeLanguage) {
    if (!allowedLanguages.includes(nextLanguage)) return;
    setLastJudgeLanguage(nextLanguage);
    saveLastJudgeLanguage(nextLanguage);
    saveCodeDraft(activeDraftScope, activeDraftKey, {
      language: nextLanguage,
      ...(reusedMockSource
        ? {
            reusedSource: {
              ...reusedMockSource,
              selectedLanguage: nextLanguage,
            },
          }
        : {}),
    });
    setDraftLanguages((previous) => ({
      ...previous,
      [activeDraftKey]: nextLanguage,
    }));
    setReusedMockSources((previous) =>
      previous[activeDraftKey]
        ? {
            ...previous,
            [activeDraftKey]: {
              ...previous[activeDraftKey],
              selectedLanguage: nextLanguage,
            },
          }
        : previous,
    );
  }

  function reuseMockSource(submission: Submission) {
    if (
      mockJudge.isPending ||
      submission.problem_id !== problemId ||
      typeof submission.source_code !== 'string'
    )
      return;
    handleSourceCodeChange(submission.source_code);
    setReusedMockSources((previous) => ({
      ...previous,
      [activeDraftKey]: {
        language: submission.language,
        legacy_language: submission.legacy_language,
      },
    }));
    saveCodeDraft(activeDraftScope, activeDraftKey, {
      reusedSource: {
        language: submission.language,
        legacy_language: submission.legacy_language,
      },
    });
    if (
      isJudgeLanguage(submission.language) &&
      allowedLanguages.includes(submission.language)
    ) {
      saveCodeDraft(activeDraftScope, activeDraftKey, {
        language: submission.language,
      });
      setDraftLanguages((previous) => ({
        ...previous,
        [activeDraftKey]: submission.language as JudgeLanguage,
      }));
    }
  }

  function handleSourceCodeChange(nextSourceCode: string) {
    const firstEdit =
      !selectedSubmissionId &&
      !reusedMockSource &&
      !activeSourceCode &&
      nextSourceCode.length > 0;
    if (firstEdit) {
      setDraftLanguages((previous) => ({
        ...previous,
        [activeDraftKey]: activeLanguage,
      }));
    }
    saveCodeDraft(activeDraftScope, activeDraftKey, {
      sourceCode: nextSourceCode,
      ...(firstEdit ? { language: activeLanguage } : {}),
    });
    setDraftSourceCodes((previous) => ({
      ...previous,
      [activeDraftKey]: nextSourceCode,
    }));
  }

  function setSubmitFeedback(draftKey: string, feedback: SubmitFeedback) {
    setSubmitFeedbackByKey((previous) => ({
      ...previous,
      [draftKey]: feedback,
    }));
  }

  function refreshProblemPolicy(error: unknown) {
    if (
      isParticipantSubmissionRestrictedError(error) ||
      isParticipantProblemViewRestrictedError(error)
    ) {
      void queryClient.invalidateQueries({
        queryKey: contestQueryKeys.publicContest(contestId),
      });
      return;
    }
    if (
      !isApiClientError(error) ||
      !['contest_language_not_allowed', 'language_not_allowed'].includes(
        error.code,
      )
    )
      return;
    void queryClient.invalidateQueries({
      queryKey: contestQueryKeys.publicContest(contestId),
    });
    if (isPreview && generalSession) {
      void queryClient.invalidateQueries({
        queryKey: contestQueryKeys.participantPreview(
          contestId,
          tokenQueryIdentity(generalSession.accessToken),
        ),
      });
    }
    void problemQuery.refetch();
  }

  const submitMutation = useMutation({
    mutationFn: async ({ language, sourceCode }: SubmitVariables) => {
      if (!problem) throw new Error('문제 정보를 불러오는 중입니다.');
      if (
        selectedSubmission &&
        selectedSubmission.problem_id !== problem.problem_id
      ) {
        throw new Error(
          '선택한 제출 코드의 문제와 현재 문제 페이지가 일치하지 않습니다.',
        );
      }

      const session = shouldUseParticipantScope
        ? await ensureParticipantSession()
        : null;
      const token = session?.accessToken;

      if (!token) {
        throw new Error('제출하려면 대회 참가 로그인이 필요합니다.');
      }

      return createSubmission(contestId, problem.problem_id, token, {
        language,
        source_code: sourceCode,
      });
    },
    onMutate: ({ draftKey }: SubmitVariables) => {
      setSubmitFeedback(draftKey, {
        message: '제출을 전송하고 있습니다.',
        status: 'loading',
      });
    },
    onSuccess: (submission, { draftKey }: SubmitVariables) => {
      setSubmitFeedback(draftKey, {
        message: '제출이 접수되었습니다.',
        status: 'ready',
      });
      void queryClient.invalidateQueries({
        queryKey: ['contest-submissions', contestId],
      });
      void queryClient.invalidateQueries({
        queryKey: ['contest-scoreboard', contestId],
      });
      void queryClient.invalidateQueries({
        queryKey: ['contest-problems', contestId],
      });
      navigate(
        `/contests/${contestId}/submissions?problemId=${encodeURIComponent(submission.problem_id)}`,
      );
    },
    onError: (error, { draftKey }: SubmitVariables) => {
      refreshProblemPolicy(error);
      setSubmitFeedback(draftKey, {
        message: formatUserApiError(error, '제출을 처리하지 못했습니다.'),
        status: 'error',
      });
    },
  });

  function submitActiveDraft() {
    if (!canSubmitActiveDraft) {
      setSubmitFeedback(activeDraftKey, {
        message: submitPanelMessage || '현재 상태에서는 제출할 수 없습니다.',
        status: 'error',
      });
      return;
    }

    const variables = {
      draftKey: activeDraftKey,
      language: activeLanguage,
      sourceCode: activeSourceCode,
    };
    if (canMockJudge) {
      mockJudge.submit({
        language: activeLanguage,
        source_code: activeSourceCode,
      });
      return;
    }
    submitMutation.mutate(variables);
  }

  return (
    <ContestPageFrame>
      <PageHeading
        eyebrow={contest.title}
        className="gap-4"
        title="문제집"
        variant="contest"
      />

      <ContestPageNavigation contest={contest} contestId={contestId} />

      {canViewProblem && !problemViewDenied ? (
        <section className="zoj-problem-view-toolbar">
          <ProblemMenuButton
            buttonRef={problemListTrigger}
            open={problemListOpen}
            panelId={problemListId}
            disabled={problems.length === 0 && !showDivisionSelectInSidebar}
            onToggle={() => setProblemListOpen((value) => !value)}
          />
          <div className="zoj-workspace-font-toolbar zoj-problem-view-controls">
            <div className="zoj-statement-tools">
              {problem &&
                notesToken &&
                !isPreview &&
                (effectiveView === 'combined' || effectiveView === 'problem') && (
                  <StatementNotes
                    key={notesPath + tokenQueryIdentity(notesToken)}
                    target={notesRoot}
                    load={(signal) =>
                      apiRequest<Notebook>(notesPath, notesToken, { signal })
                    }
                    save={(body) =>
                      apiRequest<{ revision: number }>(notesPath, notesToken, {
                        method: 'PUT',
                        body: JSON.stringify(body),
                      })
                    }
                  />
                )}
              <WorkspaceFontSizeControl
                target="statement"
                SelectComponent={Select}
              />
            </div>
            <ProblemNavigationPills
              active={effectiveView}
              allowEditorial={canViewEditorial}
              allowSubmit={canShowSubmit}
              contestId={contestId}
              problemId={problemId}
              search={location.search}
            />
          </div>
        </section>
      ) : null}

      {!problemViewDenied &&
      (problemQuery.isLoading ||
        problemsQuery.isLoading ||
        selectedSubmissionQuery.isLoading ||
        (effectiveView === 'editorial' && problemAssetsQuery.isLoading)) ? (
        <PageNotice message="문제를 불러오는 중입니다." status="loading" />
      ) : null}
      {problemViewDenied || !canViewProblem ? (
        <PageNotice
          message={
            problemViewDenied
              ? problemViewRestrictedMessage
              : contestResourceAccessMessage(
                  contest,
                  'problem',
                  hasSessionAccess,
                )
          }
          status="idle"
        />
      ) : null}
      {problemRestriction === 'submit_only' &&
      canViewProblem &&
      !problemViewDenied ? (
        <PageNotice message={problemSubmissionRestrictedMessage} />
      ) : null}
      {!problemViewDenied &&
      (problemQuery.isError ||
        problemsQuery.isError ||
        selectedSubmissionQuery.isError ||
        problemAssetsQuery.isError) ? (
        <PageNotice message="문제를 불러오지 못했습니다." status="error" />
      ) : null}

      {problem && !problemViewDenied ? (
        <div className="zoj-problem-layout" data-list-open={problemListOpen}>
          <ProblemSidebar
            open={problemListOpen}
            panelId={problemListId}
            onClose={closeProblemList}
            activeProblemId={activeProblemId}
            contestId={contestId}
            divisions={divisions}
            onDivisionChange={
              showDivisionSelectInSidebar
                ? handleSidebarDivisionChange
                : undefined
            }
            problems={problems}
            selectedDivisionId={selectedDivisionId}
            targetView={effectiveView}
            search={location.search}
          />
          <button
            className="zoj-problem-layout-scrim"
            type="button"
            aria-label="문제 목록 접기"
            aria-hidden={!problemListOpen}
            disabled={!problemListOpen}
            tabIndex={problemListOpen ? 0 : -1}
            data-open={problemListOpen}
            onClick={closeProblemList}
          />
          <div className="zoj-problem-layout__content">
            {problem && effectiveView !== 'editorial' ? (
              <ResizableProblemWorkspace
                className={`zoj-problem-workspace ${effectiveView === 'combined' ? 'is-combined' : effectiveView === 'submit' ? 'is-submit-only' : ''}`}
                mode={effectiveView}
                statement={
                  <div ref={notesRoot} style={{ display: 'contents' }}>
                    <ProblemStatementPanel
                      assets={problemAssets}
                      baseLimitsOnly
                      problem={problem}
                    />
                  </div>
                }
                editor={
                  canShowSubmit ? (
                    <ProblemSubmitPanel
                      sampleRunner={sampleRunner}
                      editorTools={contest}
                      languageService={languageService}
                      allowedLanguages={allowedLanguages}
                      canSubmit={canSubmitActiveDraft}
                      isSubmitting={
                        submitMutation.isPending || mockJudge.isPending
                      }
                      language={activeLanguage}
                      languageSelectionRequired={requiresLanguageSelection}
                      editorLanguage={viewedSourceLanguage?.editorLanguage}
                      layout={
                        effectiveView === 'submit' ? 'standalone' : 'side'
                      }
                      message={
                        effectiveView === 'submit'
                          ? submitPanelMessage
                          : submitFeedback.message
                      }
                      messageStatus={
                        effectiveView === 'submit'
                          ? submitPanelMessageStatus
                          : submitFeedback.status
                      }
                      onLanguageChange={handleLanguageChange}
                      onSourceCodeChange={handleSourceCodeChange}
                      onSubmit={submitActiveDraft}
                      problemCode={problem.problem_code}
                      problemTitle={problem.title}
                      submissionContextKey={`${contestId}:${problem.problem_id}:${activeDraftKey}:${canMockJudge ? 'mock' : 'submit'}`}
                      sourceCode={activeSourceCode}
                      submitLabel={submitPanelButtonLabel}
                      submittingLabel={canMockJudge ? '채점 중' : '제출 중'}
                      title={submitPanelTitle}
                      footer={
                        <>
                          {selectedSubmission && !reusedMockSource && (
                            <p className="mb-3 text-xs text-slate-500">
                              원본 제출 언어:{' '}
                              {submissionLanguageLabel(selectedSubmission)}.
                              {selectedSubmission.legacy_language && (
                                <>
                                  {' '}
                                  이전 실행 환경의 제출 코드입니다. 다시
                                  제출하면 현재 실행 환경의 새 제출로 처리되며
                                  이전 결과는 변경되지 않습니다.
                                </>
                              )}
                            </p>
                          )}
                          {reusedMockSource && (
                            <p className="mb-3 text-xs text-slate-500">
                              불러온 모의채점 언어:{' '}
                              {submissionLanguageLabel(reusedMockSource)}.
                              {reusedMockSource.legacy_language &&
                                ' 현재 언어를 직접 선택하면 새 실행 환경에서 다시 채점합니다.'}
                            </p>
                          )}
                          <MockJudgeResult result={mockResult} />
                          {canViewMockHistory && (
                            <MockSubmissionHistory
                              history={mockHistory}
                              loginPath={contestLoginPath(
                                contestId,
                                location.pathname + location.search,
                              )}
                              isSubmitting={mockJudge.isPending}
                              onReuse={reuseMockSource}
                            />
                          )}
                        </>
                      }
                    />
                  ) : null
                }
              />
            ) : null}

            {canViewMockHistory &&
              !canShowSubmit &&
              effectiveView !== 'editorial' && (
                <MockSubmissionHistory
                  history={mockHistory}
                  loginPath={contestLoginPath(
                    contestId,
                    location.pathname + location.search,
                  )}
                  isSubmitting={false}
                  canReuse={false}
                  onReuse={reuseMockSource}
                />
              )}

            {problem && effectiveView === 'editorial' && canViewEditorial ? (
              <section className="zoj-problem-workspace">
                <ProblemEditorialPanel
                  assets={problemAssets}
                  problem={problem}
                />
              </section>
            ) : null}
          </div>
        </div>
      ) : null}
    </ContestPageFrame>
  );
}

export default function ContestProblemDetailPage() {
  const { problemId = '', problemView } = useParams();
  const view = problemViewFromParam(problemView);

  return (
    <ContestPageShell>
      {({ contest, divisions }) => (
        <StatementFontSizeProvider>
          <ContestProblemDetailContent
            contest={contest}
            contestId={contest.contest_id}
            divisions={divisions}
            problemId={problemId}
            view={view}
          />
        </StatementFontSizeProvider>
      )}
    </ContestPageShell>
  );
}
