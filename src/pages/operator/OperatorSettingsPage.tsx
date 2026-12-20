import {
  IOI_RULES_URL,
  IOI_SCORING_DESCRIPTION,
} from '@/domains/submissionScoreboard/scoring';
import Select from '@/shared/ui/Select';
import BoardWritingSettings from '@/components/operator/BoardWritingSettings';
import {
  boardWritingSettingsFromContest,
  type BoardWritingPolicy,
} from '@/domains/serviceCommunication/boardPolicy';
import InterfaceIcon from '@/components/common/InterfaceIcon';
import RecentChangeNotice from '@/components/operator/RecentChangeNotice';
import SettingsSaveBar from '@/components/operator/SettingsSaveBar';
import PresentationAlertSettings from '@/components/operator/PresentationAlertSettings';
import {
  normalizePresentationAlertMinutes,
  parsePresentationAlertMinutes,
} from '@/domains/submissionScoreboard/presentationAlertMinutes';
import './OperatorSettingsPage.css';
import useConfirmation from '@/shared/ui/useConfirmation';
import ContestOverviewEditor from '@/components/operator/ContestOverviewEditor';
import ContestVisibilitySettings from '@/components/operator/ContestVisibilitySettings';
import {
  type FormEvent,
  type ReactNode,
  useId,
  useMemo,
  useState,
} from 'react';
import { contestOverviewText } from '@/domains/contestAdministration/overviewText';
import { useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import PageLayout from '@/components/common/PageLayout';
import { ChoiceCard } from '@/components/common/ManagementCards';
import { sharedUiText } from '@/data/uiText';
import {
  OperatorAccessGate,
  OperatorPanel,
  OperatorTabs,
} from '@/components/operator/OperatorShell';
import {
  getOperatorContestDashboard,
  updateContestSettings,
} from '@/domains/contestAdministration/api';
import {
  contestResourceAccess,
  contestStatusLabel,
  isContestEnded,
  isContestOperationLocked,
  isScheduleTbd,
} from '@/domains/contestAdministration/logic';
import type {
  Contest,
  ContestVisibility,
  ContestSettingsPatch,
  ContestResourceAccess,
  ScoreboardReleaseMode,
} from '@/domains/contestAdministration/types';
import { contestQueryKeys } from '@/domains/contestRuntime/queryKeys';
import { SCOREBOARD_RELEASE_OPTIONS } from '@/domains/submissionScoreboard/releaseModes';
import { notifyScoreboardUpdate } from '@/domains/submissionScoreboard/presentationSync';
import { judgeLanguageLabel } from '@/domains/submissionScoreboard/languageLabel';
import {
  contestJudgeLanguages,
  judgeLanguages,
} from '@/domains/submissionScoreboard/languagePreference';
import type { JudgeLanguage } from '@/domains/submissionScoreboard/types';
import { tokenQueryIdentity } from '@/domains/identityAccess/queryIdentity';
import { hasContestPermission } from '@/domains/identityAccess/permissions';
import type { StaffSession } from '@/domains/identityAccess/types';
import { formatApiError } from '@/shared/api/errors';
import { dateTimeLocalToIso, dateTimeLocalValue } from '@/shared/lib/dateTime';

type SettingsForm = BoardWritingPolicy & {
  scoring_mode: 'icpc' | 'ioi';
  sample_tests_enabled: boolean;
  lsp_enabled: boolean;
  basic_io_template_enabled: boolean;
  fast_io_template_enabled: boolean;
  visibility: ContestVisibility;
  visibility_after_end: ContestVisibility;
  end_at: string;
  freeze_at: string;
  organization_name: string;
  organizer_name: string;
  sponsor_name: string;
  overview: string;
  problem_access_after_end: ContestResourceAccess;
  scoreboard_public_during_contest: boolean;
  hide_participation_counts_before_start: boolean;
  show_staff_credits_before_end: boolean;
  show_staff_credits_after_end: boolean;
  scoreboard_access_after_end: ContestResourceAccess;
  scoreboard_release_mode: ScoreboardReleaseMode;
  presentation_freeze_alert_minutes: string;
  presentation_end_alert_minutes: string;
  start_at: string;
  status: string;
  submission_access_after_end: ContestResourceAccess;
  board_access_after_end: ContestResourceAccess;
  board_write_after_end: boolean;
  editorial_access_after_end: ContestResourceAccess;
  notice_access_after_end: ContestResourceAccess;
  mock_judging_enabled: boolean;
  freeze_submission_count_visible: boolean;
  participant_progress_visible: boolean;
  mock_judging_progress_visible: boolean;
  title: string;
};

type SettingsDraft = {
  contestId: string;
  form: SettingsForm;
};

const statusOptions = [
  ['draft', '초안'],
  ['scheduled', '예정(비공개)'],
  ['open', '예정(공개)'],
  ['running', '진행중'],
  ['ended', '종료'],
] as const;

const accessOptions: { label: string; value: ContestResourceAccess }[] = [
  { label: '비공개', value: 'private' },
  { label: '참가자 공개 유지', value: 'participants' },
  { label: '비로그인 공개', value: 'public' },
];

function normalizeVisibility(form: SettingsForm): SettingsForm {
  const next = { ...form };
  if (next.visibility_after_end === 'private') {
    for (const field of [
      'problem_access_after_end',
      'scoreboard_access_after_end',
      'submission_access_after_end',
      'board_access_after_end',
      'notice_access_after_end',
      'editorial_access_after_end',
    ] as const) {
      if (next[field] === 'public') next[field] = 'participants';
    }
  }
  return next;
}

function settingsFormFromContest(contest: Contest): SettingsForm {
  const status = contest.status === 'schedule_tbd' ? 'draft' : contest.status;

  return normalizeVisibility({
    ...boardWritingSettingsFromContest(contest),
    sample_tests_enabled: contest.sample_tests_enabled ?? true,
    lsp_enabled: contest.lsp_enabled ?? true,
    basic_io_template_enabled: contest.basic_io_template_enabled ?? true,
    fast_io_template_enabled: contest.fast_io_template_enabled ?? true,
    scoring_mode: contest.scoring_mode ?? 'icpc',
    visibility: contest.visibility ?? 'public',
    visibility_after_end: contest.visibility_after_end ?? 'public',
    end_at: dateTimeLocalValue(contest.end_at),
    freeze_at: dateTimeLocalValue(contest.freeze_at),
    organization_name: contest.organization_name,
    organizer_name: contest.organizer_name ?? '',
    sponsor_name: contest.sponsor_name ?? '',
    overview: contestOverviewText(contest.overview, contest.overview_format),
    problem_access_after_end: contestResourceAccess(contest, 'problem'),
    hide_participation_counts_before_start: Boolean(
      contest.hide_participation_counts_before_start,
    ),
    show_staff_credits_before_end:
      contest.show_staff_credits_before_end ?? true,
    show_staff_credits_after_end: contest.show_staff_credits_after_end ?? true,
    scoreboard_public_during_contest: Boolean(
      contest.scoreboard_public_during_contest,
    ),
    scoreboard_access_after_end:
      contest.scoreboard_access_after_end ?? 'private',
    scoreboard_release_mode: contest.scoreboard_release_mode ?? 'manual',
    presentation_freeze_alert_minutes: normalizePresentationAlertMinutes(
      contest.presentation_freeze_alert_minutes,
    ).join(', '),
    presentation_end_alert_minutes: normalizePresentationAlertMinutes(
      contest.presentation_end_alert_minutes,
    ).join(', '),
    start_at: dateTimeLocalValue(contest.start_at),
    status,
    submission_access_after_end: contestResourceAccess(contest, 'submission'),
    board_access_after_end: contestResourceAccess(contest, 'board'),
    board_write_after_end: Boolean(contest.board_write_after_end),
    editorial_access_after_end:
      contestResourceAccess(contest, 'problem') === 'private'
        ? 'private'
        : contestResourceAccess(contest, 'editorial'),
    notice_access_after_end: contestResourceAccess(contest, 'notice'),
    mock_judging_enabled:
      contestResourceAccess(contest, 'problem') === 'private'
        ? false
        : Boolean(contest.mock_judging_enabled),
    freeze_submission_count_visible: Boolean(
      contest.freeze_submission_count_visible,
    ),
    participant_progress_visible: contest.participant_progress_visible ?? false,
    mock_judging_progress_visible: Boolean(
      contest.mock_judging_progress_visible,
    ),
    title: contest.title,
  });
}

export default function OperatorSettingsPage() {
  const { contestId } = useParams();

  return (
    <OperatorAccessGate
      contestId={contestId}
      permission={['contest.settings.view', 'contest.settings.manage']}
    >
      {(session) =>
        contestId ? (
          <OperatorSettingsContent
            contestId={contestId}
            key={`${contestId}:${session.staff.email}`}
            session={session}
          />
        ) : (
          <PageLayout
            variant="management"
            title={sharedUiText.contestSelectionRequiredTitle}
          >
            {sharedUiText.contestSelectionRequiredBody}
          </PageLayout>
        )
      }
    </OperatorAccessGate>
  );
}

function OperatorSettingsContent({
  contestId,
  session,
}: {
  contestId: string;
  session: StaffSession;
}) {
  const token = session.accessToken;
  const canManageSettings = hasContestPermission(
    session,
    contestId,
    'contest.settings.manage',
  );
  const queryClient = useQueryClient();
  const queryIdentity = tokenQueryIdentity(token);
  const [settingsDraft, setSettingsDraft] = useState<SettingsDraft | null>(
    null,
  );
  const [languageDraft, setLanguageDraft] = useState<JudgeLanguage[] | null>();
  const [formError, setFormError] = useState('');
  const [savedMessage, setSavedMessage] = useState('');
  const { confirm, dialog } = useConfirmation();

  const dashboardQuery = useQuery({
    queryKey: ['operator', 'dashboard', contestId, queryIdentity],
    queryFn: () => getOperatorContestDashboard(contestId, token),
  });

  const contest = dashboardQuery.data?.contest;
  const savedLanguages =
    contest?.allowed_languages == null
      ? null
      : contestJudgeLanguages(contest.allowed_languages);
  const allowedLanguages =
    languageDraft === undefined ? savedLanguages : languageDraft;
  const savedSettingsForm = useMemo(
    () => (contest ? settingsFormFromContest(contest) : null),
    [contest],
  );
  const settingsForm =
    settingsDraft?.contestId === contestId
      ? settingsDraft.form
      : savedSettingsForm;
  const operationLocked = contest ? isContestOperationLocked(contest) : false;
  const isPrivateContest = settingsForm?.visibility === 'private';

  const scheduleLocked = Boolean(
    (contest && isContestEnded(contest)) ||
    (settingsForm &&
      ['ended', 'finalized', 'archived'].includes(settingsForm.status)),
  );
  const scheduleDisabled =
    !settingsForm || scheduleLocked || isScheduleTbd(settingsForm.status);
  const displayedSchedule = {
    start_at:
      scheduleLocked && contest
        ? dateTimeLocalValue(contest.start_at)
        : (settingsForm?.start_at ?? ''),
    freeze_at:
      scheduleLocked && contest
        ? dateTimeLocalValue(contest.freeze_at)
        : (settingsForm?.freeze_at ?? ''),
    end_at:
      scheduleLocked && contest
        ? dateTimeLocalValue(contest.end_at)
        : (settingsForm?.end_at ?? ''),
  };
  const quickActionsVisible = Boolean(
    settingsForm &&
    !scheduleDisabled &&
    ['open', 'running'].includes(settingsForm.status),
  );
  const invalidScheduleFields =
    settingsForm && !scheduleDisabled
      ? (['start_at', 'freeze_at', 'end_at'] as const).filter(
          (field) => dateTimeLocalToIso(settingsForm[field]) === null,
        )
      : [];
  const scheduleError = invalidScheduleFields.length
    ? `${{ start_at: '시작', freeze_at: '프리즈', end_at: '종료' }[invalidScheduleFields[0]]} 날짜와 시간을 끝까지 입력해 주세요.`
    : '';
  const alertMinutesErrors = settingsForm
    ? (['freeze', 'end'] as const)
        .map((kind) => {
          const result = parsePresentationAlertMinutes(
            settingsForm[`presentation_${kind}_alert_minutes`],
          );
          return result.error
            ? `${kind === 'freeze' ? '프리즈' : '종료'} 알림: ${result.error}`
            : '';
        })
        .filter(Boolean)
    : [];
  const alertMinutesError = alertMinutesErrors[0] || '';
  const languageError =
    allowedLanguages?.length === 0
      ? '허용할 제출 언어를 하나 이상 선택해 주세요.'
      : '';

  function setSettingsForm(
    updater: (prev: SettingsForm | null) => SettingsForm | null,
  ) {
    setSavedMessage('');
    setFormError('');
    const next = updater(settingsForm);
    setSettingsDraft(
      next ? { contestId, form: normalizeVisibility(next) } : null,
    );
  }

  function settingsPatchFromForm(form: SettingsForm): ContestSettingsPatch {
    const body: ContestSettingsPatch = {
      scoring_mode: form.scoring_mode,
      visibility: form.visibility,
      visibility_after_end: form.visibility_after_end,
      problem_access_after_end: form.problem_access_after_end,
      ...(contest?.sample_tests_enabled !== undefined
        ? { sample_tests_enabled: form.sample_tests_enabled }
        : {}),
      lsp_enabled: form.lsp_enabled,
      basic_io_template_enabled: form.basic_io_template_enabled,
      fast_io_template_enabled: form.fast_io_template_enabled,
      scoreboard_public_during_contest: form.scoreboard_public_during_contest,
      hide_participation_counts_before_start:
        form.hide_participation_counts_before_start,
      show_staff_credits_before_end: form.show_staff_credits_before_end,
      show_staff_credits_after_end: form.show_staff_credits_after_end,
      scoreboard_access_after_end: form.scoreboard_access_after_end,
      scoreboard_release_mode: form.scoreboard_release_mode,
      submission_access_after_end: form.submission_access_after_end,
      board_access_after_end: form.board_access_after_end,
      board_write_after_end: form.board_write_after_end,
      ...boardWritingSettingsFromContest(form),
      editorial_access_after_end:
        form.problem_access_after_end === 'private'
          ? 'private'
          : form.editorial_access_after_end,
      notice_access_after_end: form.notice_access_after_end,
      mock_judging_enabled:
        form.problem_access_after_end === 'private'
          ? false
          : form.mock_judging_enabled,
      freeze_submission_count_visible: form.freeze_submission_count_visible,
      participant_progress_visible: form.participant_progress_visible,
      mock_judging_progress_visible: form.participant_progress_visible
        ? false
        : form.mock_judging_progress_visible,
    };

    for (const kind of ['freeze', 'end'] as const) {
      const field = `presentation_${kind}_alert_minutes` as const;
      const parsed = parsePresentationAlertMinutes(form[field]);
      if (!parsed.error) body[field] = parsed.minutes;
    }

    if (!scheduleLocked && !isScheduleTbd(form.status)) {
      for (const field of ['start_at', 'freeze_at', 'end_at'] as const) {
        const value = dateTimeLocalToIso(form[field]);
        if (value !== null) body[field] = value;
      }
    }

    if (!operationLocked) {
      body.organization_name = form.organization_name.trim();
      body.organizer_name = form.organizer_name.trim();
      body.sponsor_name = form.sponsor_name.trim();
      body.overview = form.overview;
      body.status = form.status;
      body.title = form.title.trim();
    }

    return body;
  }

  function changedSettingsPatch(form: SettingsForm): ContestSettingsPatch {
    const next = settingsPatchFromForm(form);
    const previous = savedSettingsForm
      ? settingsPatchFromForm(savedSettingsForm)
      : {};
    const patch = Object.fromEntries(
      Object.entries(next).filter(([key, value]) => {
        const saved = previous[key as keyof ContestSettingsPatch];
        return Array.isArray(value)
          ? JSON.stringify(value) !== JSON.stringify(saved)
          : value !== saved;
      }),
    ) as ContestSettingsPatch;
    if (
      languageDraft !== undefined &&
      JSON.stringify(languageDraft) !== JSON.stringify(savedLanguages)
    ) {
      patch.allowed_languages = languageDraft;
    }
    return patch;
  }
  const changedCount = settingsForm
    ? Object.keys(changedSettingsPatch(settingsForm)).length +
      alertMinutesErrors.length +
      invalidScheduleFields.length
    : 0;

  const updateSettingsMutation = useMutation({
    mutationFn: (body: ContestSettingsPatch) =>
      updateContestSettings(contestId, token, body),
    onSuccess: (updated, body) => {
      queryClient.setQueryData(
        ['operator', 'dashboard', contestId, queryIdentity],
        (previous: typeof dashboardQuery.data) =>
          previous ? { ...previous, contest: updated } : previous,
      );
      setSettingsDraft(null);
      setLanguageDraft(undefined);
      setFormError('');
      setSavedMessage('설정이 저장되었습니다.');
      void queryClient.invalidateQueries({
        queryKey: ['operator', 'dashboard', contestId],
      });
      void queryClient.invalidateQueries({
        queryKey: contestQueryKeys.publicContest(contestId),
      });
      if (
        [
          'allowed_languages',
          'sample_tests_enabled',
          'lsp_enabled',
          'basic_io_template_enabled',
          'fast_io_template_enabled',
        ].some((field) => field in body)
      ) {
        void queryClient.invalidateQueries({
          queryKey: ['participant-preview', contestId],
        });
      }
      notifyScoreboardUpdate(contestId);
    },
  });

  function handleSettingsSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (scheduleError) {
      setFormError(scheduleError);
      return;
    }
    if (alertMinutesError) {
      setFormError(alertMinutesError);
      return;
    }
    if (languageError) {
      setFormError(languageError);
      return;
    }
    if (!settingsForm?.title.trim() || !settingsForm.organization_name.trim()) {
      setFormError(
        '대회명과 주최 기관을 입력해야 합니다. 기본 정보에서 확인해 주세요.',
      );
      return;
    }

    if (!changedCount || updateSettingsMutation.isPending) return;
    setSavedMessage('');
    updateSettingsMutation.mutate(changedSettingsPatch(settingsForm));
  }

  function updateDate(name: 'start_at' | 'end_at' | 'freeze_at', date: Date) {
    setSettingsForm((prev) =>
      prev ? { ...prev, [name]: dateTimeLocalValue(date.toISOString()) } : prev,
    );
  }

  function applyQuickAction(
    action:
      | 'start-now'
      | 'end-10'
      | 'end-30'
      | 'freeze-now'
      | 'freeze-30'
      | 'freeze-60',
  ) {
    if (!quickActionsVisible || updateSettingsMutation.isPending) return;
    const now = new Date();
    const addMinutes = (minutes: number) =>
      new Date(now.getTime() + minutes * 60_000);

    if (action === 'start-now') {
      setSettingsForm((prev) =>
        prev
          ? {
              ...prev,
              start_at: dateTimeLocalValue(now.toISOString()),
              status: 'running',
            }
          : prev,
      );
      return;
    }

    if (action === 'end-10') updateDate('end_at', addMinutes(10));
    if (action === 'end-30') updateDate('end_at', addMinutes(30));
    if (action === 'freeze-now') updateDate('freeze_at', now);
    if (action === 'freeze-30') updateDate('freeze_at', addMinutes(30));
    if (action === 'freeze-60') updateDate('freeze_at', addMinutes(60));
  }

  return (
    <PageLayout
      navigation={<OperatorTabs contestId={contestId} />}
      actions={
        canManageSettings ? (
          <RecentChangeNotice contestId={contestId} token={token} />
        ) : undefined
      }
      variant="management"
      description="대회 정보, 일정과 공개 범위를 조정합니다."
      eyebrow="Operator"
      title="대회 설정"
      width="full"
    >
      {dialog}

      {dashboardQuery.error ? (
        <ErrorBox
          error={dashboardQuery.error}
          fallback="설정 데이터를 불러오지 못했습니다"
        />
      ) : null}

      {canManageSettings ||
      hasContestPermission(session, contestId, 'contest.settings.view') ? (
        <div className="grid min-w-0 gap-6">
          <OperatorPanel
            description="대회 기본 정보와 공개 정책을 수정합니다."
            title="대회 설정"
          >
            {settingsForm ? (
              <form
                className="operator-settings-form"
                noValidate
                onSubmit={handleSettingsSubmit}
              >
                <p className="text-sm leading-6 text-slate-600">
                  필요한 항목을 펼쳐 수정하세요. 변경한 값만 저장되며, 화면
                  아래에서 언제든 저장할 수 있습니다.
                </p>
                <fieldset
                  disabled={
                    !canManageSettings || updateSettingsMutation.isPending
                  }
                  className="grid min-w-0 gap-3"
                >
                  {operationLocked ? (
                    <p className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-800">
                      대회가 진행 중이어서 기본 정보와 상태 변경은 잠겨
                      있습니다. 일정, 제출 언어, 공개 범위와 채점 진행률을
                      조정할 수 있습니다.
                    </p>
                  ) : null}
                  <SettingsSection
                    title="기본 정보"
                    summary={`${contestStatusLabel(settingsForm.status)} · ${settingsForm.title || '대회명 미입력'}`}
                    defaultOpen
                    description="대회 목록과 소개 화면에 표시할 정보를 입력합니다."
                    hint={
                      operationLocked
                        ? '진행 중인 대회의 기본 정보와 상태는 변경할 수 없습니다.'
                        : '‘예정(비공개)’는 운영자만 확인하는 준비 단계입니다. 참가자에게 보이게 하려면 ‘예정(공개)’로 변경하세요.'
                    }
                  >
                    <div className="grid gap-4 lg:grid-cols-[10rem_minmax(0,1fr)]">
                      <label className="grid gap-2 text-sm font-semibold text-slate-700">
                        상태
                        <Select
                          className="h-11 rounded-lg border border-slate-200 px-3 text-sm font-medium text-slate-950 transition outline-none focus:border-indigo-400 focus:ring-4 focus:ring-indigo-100 disabled:bg-slate-50 disabled:text-slate-400"
                          disabled={operationLocked}
                          onChange={(event) =>
                            setSettingsForm((prev) =>
                              prev
                                ? { ...prev, status: event.target.value }
                                : prev,
                            )
                          }
                          value={settingsForm.status}
                        >
                          {statusOptions.map(([value, label]) => (
                            <option key={value} value={value}>
                              {label}
                            </option>
                          ))}
                        </Select>
                      </label>
                      <TextInput
                        disabled={operationLocked}
                        label="대회명"
                        onChange={(value) =>
                          setSettingsForm((prev) =>
                            prev ? { ...prev, title: value } : prev,
                          )
                        }
                        value={settingsForm.title}
                      />
                    </div>
                    <div className="grid gap-4 sm:grid-cols-3">
                      {(
                        [
                          ['organization_name', '주최 기관'],
                          ['organizer_name', '주관 기관'],
                          ['sponsor_name', '후원 기관'],
                        ] as const
                      ).map(([field, label]) => (
                        <TextInput
                          key={field}
                          disabled={operationLocked}
                          label={label}
                          maxLength={255}
                          onChange={(value) =>
                            setSettingsForm((prev) =>
                              prev ? { ...prev, [field]: value } : prev,
                            )
                          }
                          value={settingsForm[field]}
                        />
                      ))}
                    </div>
                    <ContestOverviewEditor
                      showPreview={false}
                      disabled={
                        operationLocked || updateSettingsMutation.isPending
                      }
                      onChange={(overview) =>
                        setSettingsForm((prev) =>
                          prev ? { ...prev, overview } : prev,
                        )
                      }
                      value={settingsForm.overview}
                    />
                  </SettingsSection>
                  <SettingsSection
                    title="채점 방식"
                    summary={
                      settingsForm.scoring_mode === 'ioi'
                        ? 'IOI 점수제 · 서브태스크별 최고점 합산'
                        : 'ICPC · 해결 수와 페널티'
                    }
                    description={
                      contest?.scoring_mode_locked
                        ? '제출·테스트 또는 결과 공개 기록이 있어 채점 방식을 변경할 수 없습니다.'
                        : '참가자 제출·운영자 테스트·모의채점·참가자 미리보기 전에 채점 방식을 선택하세요.'
                    }
                    disabled={
                      Boolean(contest?.scoring_mode_locked) ||
                      updateSettingsMutation.isPending
                    }
                  >
                    <div className="grid gap-3 sm:grid-cols-2">
                      <ChoiceCard
                        type="radio"
                        name="scoring_mode"
                        checked={settingsForm.scoring_mode === 'icpc'}
                        title="ICPC · 정답 / 오답"
                        description="푼 문제 수가 많은 팀이 우선이며, 동점이면 기존 페널티 규칙을 적용합니다."
                        onChange={() =>
                          setSettingsForm((prev) =>
                            prev ? { ...prev, scoring_mode: 'icpc' } : prev,
                          )
                        }
                      />
                      <ChoiceCard
                        type="radio"
                        name="scoring_mode"
                        checked={settingsForm.scoring_mode === 'ioi'}
                        title="IOI · 점수제"
                        description={IOI_SCORING_DESCRIPTION}
                        onChange={() =>
                          setSettingsForm((prev) =>
                            prev ? { ...prev, scoring_mode: 'ioi' } : prev,
                          )
                        }
                      />
                    </div>
                    <p className="mt-3 text-xs leading-5 text-slate-500">
                      서브태스크는 문제의 테스트케이스에서 설정합니다.
                      서브태스크가 없는 문제는 0점 또는 100점입니다.{' '}
                      <a
                        className="font-medium text-indigo-700 underline underline-offset-4"
                        href={IOI_RULES_URL}
                        target="_blank"
                        rel="noreferrer"
                      >
                        IOI 채점 규칙 ↗
                      </a>
                    </p>
                  </SettingsSection>
                  {contest?.lsp_enabled !== undefined ? (
                    <SettingsSection
                      title="코드 편집기 지원"
                      summary={[
                        ...(contest.sample_tests_enabled !== undefined
                          ? [
                              settingsForm.sample_tests_enabled
                                ? '예제 테스트 사용'
                                : '예제 테스트 사용 안 함',
                            ]
                          : []),
                        settingsForm.lsp_enabled
                          ? '자동완성 사용'
                          : '자동완성 사용 안 함',
                        settingsForm.basic_io_template_enabled
                          ? '기본 입출력 사용'
                          : '기본 입출력 사용 안 함',
                        settingsForm.fast_io_template_enabled
                          ? '빠른 입출력 사용'
                          : '빠른 입출력 사용 안 함',
                      ].join(' · ')}
                      description="이 대회의 문제 풀이 화면에서 제공할 기능을 각각 선택합니다. 종료 후 모의채점에도 동일하게 적용됩니다."
                    >
                      <div className="grid gap-3">
                        {(
                          [
                            {
                              field: 'sample_tests_enabled',
                              title: '예제 테스트',
                              description:
                                '제출 전에 공개 예제로 코드를 실행하고 결과와 오류 로그를 확인할 수 있습니다.',
                            },
                            {
                              field: 'lsp_enabled',
                              title: '자동완성',
                              description:
                                '선택한 언어의 자동완성, 오류 진단, 코드 설명을 제공합니다.',
                            },
                            {
                              field: 'basic_io_template_enabled',
                              title: '기본 입출력 템플릿',
                              description:
                                '선택한 언어의 기본 코드 템플릿을 제공합니다.',
                            },
                            {
                              field: 'fast_io_template_enabled',
                              title: '빠른 입출력 템플릿',
                              description:
                                '선택한 언어의 빠른 입출력 코드 템플릿을 제공합니다.',
                            },
                          ] as const
                        )
                          .filter(
                            (item) =>
                              item.field !== 'sample_tests_enabled' ||
                              contest.sample_tests_enabled !== undefined,
                          )
                          .map(({ field, title, description }) => (
                            <ChoiceCard
                              key={field}
                              type="checkbox"
                              name={field}
                              title={title}
                              description={description}
                              checked={settingsForm[field]}
                              onChange={(checked) =>
                                setSettingsForm((prev) =>
                                  prev ? { ...prev, [field]: checked } : prev,
                                )
                              }
                            />
                          ))}
                      </div>
                    </SettingsSection>
                  ) : null}
                  <ContestSubmissionLanguageSettings
                    value={allowedLanguages}
                    error={languageError}
                    onChange={(value) => {
                      setSavedMessage('');
                      setFormError('');
                      setLanguageDraft(value);
                    }}
                  />
                  <SettingsSection
                    title="대회 일정"
                    summary={
                      !scheduleLocked && isScheduleTbd(settingsForm.status)
                        ? '초안 · 일정 미설정'
                        : `${displayedSchedule.start_at.replace('T', ' ')} ~ ${displayedSchedule.end_at.replace('T', ' ')}`
                    }
                    disabled={
                      scheduleDisabled || updateSettingsMutation.isPending
                    }
                    description={
                      scheduleLocked
                        ? '종료된 대회의 일정은 변경할 수 없습니다.'
                        : isScheduleTbd(settingsForm.status)
                          ? '초안에서는 일정 입력이 잠깁니다. 기본 정보에서 예정 상태로 변경하세요.'
                          : `시작·프리즈·종료 시간을 설정합니다. 시간대: ${Intl.DateTimeFormat().resolvedOptions().timeZone}`
                    }
                    hint={
                      scheduleLocked
                        ? undefined
                        : '변경한 일정은 화면 아래 ‘변경사항 저장’을 누르면 반영됩니다.'
                    }
                  >
                    <div className="zoj-settings-fields">
                      <DateInput
                        label="시작"
                        name="start_at"
                        setForm={setSettingsForm}
                        value={displayedSchedule.start_at}
                      />
                      <DateInput
                        label="프리즈"
                        name="freeze_at"
                        setForm={setSettingsForm}
                        value={displayedSchedule.freeze_at}
                      />
                      <DateInput
                        label="종료"
                        name="end_at"
                        setForm={setSettingsForm}
                        value={displayedSchedule.end_at}
                      />
                    </div>
                  </SettingsSection>
                  {quickActionsVisible ? (
                    <QuickActions
                      currentStatus={settingsForm.status}
                      disabled={updateSettingsMutation.isPending}
                      onAction={applyQuickAction}
                    />
                  ) : null}
                  <SettingsSection
                    title="대회 공개"
                    summary={`대회 ${settingsForm.visibility === 'public' ? '공개' : '비공개'} · 종료 후 ${settingsForm.visibility_after_end === 'public' ? '공개' : '비공개'}`}
                  >
                    <ContestVisibilitySettings
                      visibility={settingsForm.visibility}
                      afterEnd={settingsForm.visibility_after_end}
                      onChange={(field, value) =>
                        setSettingsForm((prev) =>
                          prev ? { ...prev, [field]: value } : prev,
                        )
                      }
                    />
                  </SettingsSection>
                  <SettingsSection
                    title="대회 개요 크레딧"
                    summary={`종료 전 ${settingsForm.show_staff_credits_before_end ? '표시' : '숨김'} · 종료 후 ${settingsForm.show_staff_credits_after_end ? '표시' : '숨김'}`}
                    description="대회 개요에 역할별 이름과 등록된 ZOJ 아이디를 표시합니다."
                  >
                    <div className="zoj-settings-fields">
                      <ChoiceCard
                        type="checkbox"
                        checked={settingsForm.show_staff_credits_before_end}
                        title="시작 전·진행 중 표시"
                        onChange={(checked) =>
                          setSettingsForm((prev) =>
                            prev
                              ? {
                                  ...prev,
                                  show_staff_credits_before_end: checked,
                                }
                              : prev,
                          )
                        }
                      />
                      <ChoiceCard
                        type="checkbox"
                        checked={settingsForm.show_staff_credits_after_end}
                        title="종료 후 표시"
                        onChange={(checked) =>
                          setSettingsForm((prev) =>
                            prev
                              ? {
                                  ...prev,
                                  show_staff_credits_after_end: checked,
                                }
                              : prev,
                          )
                        }
                      />
                    </div>
                  </SettingsSection>
                  <SettingsSection
                    title="시작 전 참가 규모"
                    summary={
                      settingsForm.hide_participation_counts_before_start
                        ? '시작 전 숨김'
                        : '공개'
                    }
                  >
                    <ChoiceCard
                      type="checkbox"
                      checked={
                        settingsForm.hide_participation_counts_before_start
                      }
                      title="대회 시작 전 참가팀 수·참가인원 숨기기"
                      description="대회 시작 전에는 비로그인·참가자 화면과 공개 API에서 참가팀 수와 참가인원을 숨깁니다. 시작 시각부터 자동으로 공개되며 운영자의 내부 집계는 계속 표시됩니다."
                      onChange={(checked) =>
                        setSettingsForm((prev) =>
                          prev
                            ? {
                                ...prev,
                                hide_participation_counts_before_start: checked,
                              }
                            : prev,
                        )
                      }
                    />
                  </SettingsSection>
                  <SettingsSection
                    title="진행 중 스코어보드 공개"
                    summary={
                      isPrivateContest
                        ? '비공개 대회 · 사용 불가'
                        : settingsForm.scoreboard_public_during_contest
                          ? '미참가자도 열람 가능'
                          : '참가자만 열람'
                    }
                  >
                    <ChoiceCard
                      checked={
                        !isPrivateContest &&
                        settingsForm.scoreboard_public_during_contest
                      }
                      disabled={isPrivateContest}
                      type="checkbox"
                      title="미참가자에게 스코어보드 공개"
                      description={
                        isPrivateContest
                          ? '비공개 대회에서는 미참가자에게 스코어보드를 공개할 수 없습니다. 대회 공개 범위를 공개로 바꾸면 이 설정을 사용할 수 있습니다.'
                          : '이 설정을 켜면 로그인 여부와 관계없이 대회에 참가하지 않은 사람도 진행 중인 공개 대회의 스코어보드를 볼 수 있습니다. 프리즈와 미공개 결과 숨김은 그대로 적용됩니다. 종료 후에는 아래 ‘종료 후 자료 공개 범위’ 설정을 따릅니다.'
                      }
                      onChange={(checked) =>
                        setSettingsForm((prev) =>
                          prev
                            ? {
                                ...prev,
                                scoreboard_public_during_contest: checked,
                              }
                            : prev,
                        )
                      }
                    />
                  </SettingsSection>
                  <SettingsSection
                    title="프레젠테이션 일정 알림"
                    summary={(['freeze', 'end'] as const)
                      .map((kind) => {
                        const parsed = parsePresentationAlertMinutes(
                          settingsForm[`presentation_${kind}_alert_minutes`],
                        );
                        const label = kind === 'freeze' ? '프리즈' : '종료';
                        return parsed.error
                          ? `${label} 입력 확인`
                          : `${label} ${parsed.minutes.length ? `${parsed.minutes.slice(0, 4).join('·')}분 전${parsed.minutes.length > 4 ? ` 외 ${parsed.minutes.length - 4}개` : ''}` : '알림 끔'}`;
                      })
                      .join(' / ')}
                    description="몇 분 전에 안내할지 쉼표로 구분해 입력하세요. 비워 두면 해당 분 단위 알림을 끕니다."
                    hint="기본값은 각각 30·20·10·5분 전입니다. 변경사항을 저장하면 프레젠테이션 스코어보드에 적용됩니다."
                  >
                    <PresentationAlertSettings
                      freezeMinutes={
                        settingsForm.presentation_freeze_alert_minutes
                      }
                      endMinutes={settingsForm.presentation_end_alert_minutes}
                      onChange={(kind, value) =>
                        setSettingsForm((prev) =>
                          prev
                            ? {
                                ...prev,
                                [`presentation_${kind}_alert_minutes`]: value,
                              }
                            : prev,
                        )
                      }
                    />
                  </SettingsSection>
                  <SettingsSection
                    title="종료 후 순위 공개 방식"
                    summary={
                      SCOREBOARD_RELEASE_OPTIONS.find(
                        (option) =>
                          option.value === settingsForm.scoreboard_release_mode,
                      )?.label
                    }
                    description="참가자 스코어보드와 프레젠테이션에 같은 방식이 적용됩니다. 발표 조작은 운영자 스코어보드 탭에서 합니다."
                    disabled={Boolean(contest?.scoreboard_release_locked)}
                    hint="누가 볼 수 있는지는 아래 ‘종료 후 자료 공개 범위 → 스코어보드’에서 별도로 정합니다. 순위를 공개해도 열람 범위가 비공개이면 참가자는 볼 수 없습니다."
                  >
                    {SCOREBOARD_RELEASE_OPTIONS.map((option) => (
                      <ChoiceCard
                        key={option.value}
                        checked={
                          settingsForm.scoreboard_release_mode === option.value
                        }
                        name="scoreboard_release_mode"
                        value={option.value}
                        title={option.label}
                        description={option.description}
                        hint={option.flow.join(' → ')}
                        onChange={() =>
                          setSettingsForm((prev) =>
                            prev
                              ? {
                                  ...prev,
                                  scoreboard_release_mode: option.value,
                                }
                              : prev,
                          )
                        }
                      />
                    ))}
                    <p className="zoj-settings-card__description">
                      {contest?.scoreboard_release_locked
                        ? '이미 순위 공개를 시작한 유형이 있어 공개 방식을 변경할 수 없습니다.'
                        : '새 대회의 기본값은 리졸버입니다. 순위별·결과 순차 공개는 발표 시작 시 성적을 고정합니다. 운영진 일괄 공개는 버튼을 누른 뒤 남은 채점과 재채점 결과도 계속 반영합니다.'}
                    </p>
                  </SettingsSection>
                  <SettingsSection
                    title="종료 후 자료 공개 범위"
                    summary={`문제집 ${accessOptions.find((option) => option.value === settingsForm.problem_access_after_end)?.label} · 스코어보드 ${accessOptions.find((option) => option.value === settingsForm.scoreboard_access_after_end)?.label}`}
                    description={
                      settingsForm.visibility_after_end === 'private'
                        ? '종료 후 비공개 대회입니다. 각 자료를 참가자에게 공개하거나 운영자만 볼 수 있게 설정하세요.'
                        : '종료 후 각 자료를 누가 볼 수 있는지 선택하세요. 대회가 공개인 동안 문제집·스코어보드·채점현황의 비로그인 공개가 적용됩니다. 해설은 종료 후에만 공개됩니다.'
                    }
                    hint="문제집을 비공개로 바꾸면 해설도 비공개로 바뀌고 모의채점이 꺼집니다. 게시판 작성 허용은 아래에서 별도로 설정합니다."
                  >
                    <dl className="grid gap-3 text-xs leading-5 sm:grid-cols-3">
                      <div className="zoj-settings-note">
                        <dt className="font-semibold text-slate-700">비공개</dt>
                        <dd className="mt-1">
                          종료 후 참가자와 방문자가 볼 수 없습니다.
                        </dd>
                      </div>
                      <div className="zoj-settings-note">
                        <dt className="font-semibold text-slate-700">
                          참가자 공개 유지
                        </dt>
                        <dd className="mt-1">
                          해당 대회 참가자로 로그인하면 볼 수 있습니다.
                        </dd>
                      </div>
                      {settingsForm.visibility_after_end === 'public' ? (
                        <div className="zoj-settings-note">
                          <dt className="font-semibold text-slate-700">
                            비로그인 공개
                          </dt>
                          <dd className="mt-1">
                            로그인하지 않은 방문자도 볼 수 있습니다.
                          </dd>
                        </div>
                      ) : null}
                    </dl>
                    <div className="zoj-settings-resources">
                      <AccessSelect
                        allowPublic={
                          settingsForm.visibility_after_end === 'public'
                        }
                        helperText="문제 목록과 문제 본문의 공개 범위입니다. 비공개로 바꾸면 해설도 비공개로 바뀌고 모의채점이 꺼집니다."
                        label="문제집"
                        onChange={(value) =>
                          setSettingsForm((prev) =>
                            prev
                              ? {
                                  ...prev,
                                  problem_access_after_end: value,
                                  editorial_access_after_end:
                                    value === 'private'
                                      ? 'private'
                                      : prev.editorial_access_after_end,
                                  mock_judging_enabled:
                                    value === 'private'
                                      ? false
                                      : prev.mock_judging_enabled,
                                }
                              : prev,
                          )
                        }
                        value={settingsForm.problem_access_after_end}
                      />
                      <AccessSelect
                        allowPublic={
                          settingsForm.visibility_after_end === 'public'
                        }
                        label="스코어보드"
                        helperText="순위와 팀별 성적을 누가 볼 수 있는지 정합니다. 위에서 선택한 종료 후 순위 공개 방식과 별도로 적용됩니다."
                        onChange={(value) =>
                          setSettingsForm((prev) =>
                            prev
                              ? { ...prev, scoreboard_access_after_end: value }
                              : prev,
                          )
                        }
                        value={settingsForm.scoreboard_access_after_end}
                      />
                      <AccessSelect
                        allowPublic={
                          settingsForm.visibility_after_end === 'public'
                        }
                        label="채점현황"
                        helperText="제출 목록과 채점 결과의 열람 범위입니다. 제출 소스 코드의 열람 권한과는 별개입니다."
                        onChange={(value) =>
                          setSettingsForm((prev) =>
                            prev
                              ? { ...prev, submission_access_after_end: value }
                              : prev,
                          )
                        }
                        value={settingsForm.submission_access_after_end}
                      />
                      <AccessSelect
                        allowPublic={
                          settingsForm.visibility_after_end === 'public'
                        }
                        label="게시판"
                        helperText="종료 후 게시판을 열람할 수 있는 대상입니다. 글을 쓰게 하려면 아래 ‘게시판 작성 허용’도 켜세요."
                        onChange={(value) =>
                          setSettingsForm((prev) =>
                            prev
                              ? { ...prev, board_access_after_end: value }
                              : prev,
                          )
                        }
                        value={settingsForm.board_access_after_end}
                      />
                      <AccessSelect
                        allowPublic={
                          settingsForm.visibility_after_end === 'public'
                        }
                        disabled={
                          settingsForm.problem_access_after_end === 'private'
                        }
                        helperText={
                          settingsForm.problem_access_after_end === 'private'
                            ? '문제집 종료 후 공개가 켜져야 해설 공개 범위를 설정할 수 있습니다.'
                            : '해설은 대회 종료 후에만 공개됩니다.'
                        }
                        label="해설"
                        onChange={(value) =>
                          setSettingsForm((prev) =>
                            prev
                              ? { ...prev, editorial_access_after_end: value }
                              : prev,
                          )
                        }
                        value={settingsForm.editorial_access_after_end}
                      />
                      <AccessSelect
                        allowPublic={
                          settingsForm.visibility_after_end === 'public'
                        }
                        label="공지"
                        helperText="대회 종료 후 공지사항을 열람할 수 있는 대상입니다."
                        onChange={(value) =>
                          setSettingsForm((prev) =>
                            prev
                              ? { ...prev, notice_access_after_end: value }
                              : prev,
                          )
                        }
                        value={settingsForm.notice_access_after_end}
                      />
                    </div>
                  </SettingsSection>

                  <SettingsSection
                    title="제출"
                    summary={
                      settingsForm.freeze_submission_count_visible
                        ? '프리즈 이후 횟수 보이기'
                        : settingsForm.participant_progress_visible
                          ? '진행률 보이기'
                          : settingsForm.mock_judging_progress_visible
                            ? '정규 제출 가리기 · 모의채점 보이기'
                            : '진행률 가리기'
                    }
                    description="채점 진행률과 프리즈 이후 제출 횟수의 공개 여부를 정합니다."
                  >
                    <ChoiceCard
                      checked={settingsForm.freeze_submission_count_visible}
                      type="checkbox"
                      title="프리즈 이후 제출 횟수 표시"
                      description="프리즈 중 미공개 제출 횟수를 ?n으로 표시합니다. 모든 순위 공개 방식과 참가자·발표 화면에 적용되며, 채점 결과와 실제 순위는 공개하지 않습니다. 꺼두면 공개된 기존 기록만 표시합니다."
                      onChange={(checked) =>
                        setSettingsForm((prev) =>
                          prev
                            ? {
                                ...prev,
                                freeze_submission_count_visible: checked,
                              }
                            : prev,
                        )
                      }
                    />
                    <h4 className="mt-4 text-sm font-semibold text-slate-800">
                      참가자 채점 진행률
                    </h4>
                    <div className="zoj-settings-fields">
                      <ChoiceCard
                        checked={settingsForm.participant_progress_visible}
                        name="participant_progress_visible"
                        value="visible"
                        title="보이기"
                        description="테스트케이스 진행률과 채점 대기 정보를 표시합니다."
                        onChange={() =>
                          setSettingsForm((prev) =>
                            prev
                              ? {
                                  ...prev,
                                  participant_progress_visible: true,
                                  mock_judging_progress_visible: false,
                                }
                              : prev,
                          )
                        }
                      />
                      <ChoiceCard
                        checked={!settingsForm.participant_progress_visible}
                        name="participant_progress_visible"
                        value="hidden"
                        title="가리기"
                        description="진행률과 대기 순번을 가리고, 채점 경과 시간만 표시합니다."
                        onChange={() =>
                          setSettingsForm((prev) =>
                            prev
                              ? {
                                  ...prev,
                                  participant_progress_visible: false,
                                }
                              : prev,
                          )
                        }
                      />
                    </div>
                    {!settingsForm.participant_progress_visible ? (
                      <ChoiceCard
                        checked={settingsForm.mock_judging_progress_visible}
                        type="checkbox"
                        title="모의채점 진행률 보이기"
                        description="정규 제출의 진행률은 가린 채 모의채점 진행률만 보여줍니다. 꺼두면 모의채점도 경과 시간만 표시합니다."
                        onChange={(checked) =>
                          setSettingsForm((prev) =>
                            prev
                              ? {
                                  ...prev,
                                  mock_judging_progress_visible: checked,
                                }
                              : prev,
                          )
                        }
                      />
                    ) : null}
                  </SettingsSection>
                  <SettingsSection
                    title="게시판 작성 범위"
                    summary={`질문 기본 ${settingsForm.board_question_default_visibility === 'public' ? '공개' : '비공개'} · 댓글 ${settingsForm.board_comment_default_scope === 'all' ? '전체' : '운영진만'}`}
                    description="질문의 기본 공개 범위와 댓글 작성 권한을 정하고, 참가자의 선택을 허용하거나 특정 범위로 고정합니다."
                  >
                    <BoardWritingSettings
                      value={settingsForm}
                      onChange={(value) =>
                        setSettingsForm((prev) =>
                          prev ? { ...prev, ...value } : prev,
                        )
                      }
                    />
                  </SettingsSection>
                  <SettingsSection
                    title="종료 후 참여"
                    summary={`게시판 작성 ${settingsForm.board_write_after_end ? '허용' : '차단'} · 모의채점 ${settingsForm.mock_judging_enabled ? '사용' : '사용 안 함'}`}
                    description="대회가 끝난 뒤에도 질문을 주고받거나 문제를 연습할 수 있도록 설정합니다."
                  >
                    <ChoiceCard
                      checked={settingsForm.board_write_after_end}
                      type="checkbox"
                      title="대회 종료 후 게시판 작성 허용"
                      description="참가자가 질문과 댓글을 작성할 수 있습니다. 게시판 공개 범위가 비공개이면 작성도 차단됩니다."
                      onChange={(checked) =>
                        setSettingsForm((prev) =>
                          prev
                            ? {
                                ...prev,
                                board_write_after_end: checked,
                              }
                            : prev,
                        )
                      }
                    />
                    <ChoiceCard
                      checked={settingsForm.mock_judging_enabled}
                      disabled={
                        settingsForm.problem_access_after_end === 'private'
                      }
                      type="checkbox"
                      title="모의채점"
                      description="문제집을 볼 수 있는 사용자가 연습 제출로 채점 결과를 확인합니다. 일반 채점현황과 스코어보드에는 기록하지 않습니다."
                      hint={
                        settingsForm.problem_access_after_end === 'private'
                          ? '문제집을 참가자 또는 비로그인 공개로 바꾸면 사용할 수 있습니다.'
                          : '모의채점 결과는 대회 순위에 반영되지 않습니다.'
                      }
                      onChange={(checked) =>
                        setSettingsForm((prev) =>
                          prev
                            ? {
                                ...prev,
                                mock_judging_enabled: checked,
                              }
                            : prev,
                        )
                      }
                    />
                  </SettingsSection>
                </fieldset>
                {canManageSettings ? (
                  <SettingsSaveBar
                    changedCount={changedCount}
                    pending={updateSettingsMutation.isPending}
                    savedMessage={savedMessage}
                    saveDisabled={Boolean(alertMinutesError || languageError)}
                    error={
                      formError ||
                      alertMinutesError ||
                      languageError ||
                      (updateSettingsMutation.error
                        ? formatApiError(
                            updateSettingsMutation.error,
                            '저장에 실패했습니다. 다시 시도해 주세요.',
                          )
                        : '')
                    }
                    onReset={async () => {
                      if (
                        await confirm(
                          '아직 저장하지 않은 변경사항을 모두 되돌릴까요?',
                          {
                            title: '설정 변경 취소',
                            confirmLabel: '되돌리기',
                          },
                        )
                      ) {
                        setSettingsDraft(null);
                        setLanguageDraft(undefined);
                        setFormError('');
                        setSavedMessage('');
                        updateSettingsMutation.reset();
                      }
                    }}
                  />
                ) : null}
              </form>
            ) : (
              <p className="text-sm font-medium text-slate-600">
                대회 설정을 불러오는 중입니다.
              </p>
            )}
          </OperatorPanel>
        </div>
      ) : null}
    </PageLayout>
  );
}

function ContestSubmissionLanguageSettings({
  value,
  error,
  onChange,
}: {
  value: JudgeLanguage[] | null;
  error: string;
  onChange: (value: JudgeLanguage[] | null) => void;
}) {
  const errorId = useId();

  return (
    <SettingsSection
      title="허용 제출 언어"
      summary={
        value === null
          ? '플랫폼 기본값'
          : value.length
            ? value.map(judgeLanguageLabel).join(' · ')
            : '언어 선택 필요'
      }
      description="참가자는 대회와 문제에서 모두 허용한 언어로 새 코드를 제출할 수 있습니다."
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <ChoiceCard
          name="contest_language_policy"
          value="default"
          title="플랫폼 기본값"
          description="플랫폼이 지원하는 언어를 사용합니다."
          checked={value === null}
          onChange={() => onChange(null)}
        />
        <ChoiceCard
          name="contest_language_policy"
          value="custom"
          title="언어 직접 선택"
          description="대회에서 허용할 언어를 지정합니다."
          checked={value !== null}
          onChange={() => onChange([...judgeLanguages])}
        />
      </div>
      {value !== null && (
        <fieldset
          aria-describedby={error ? errorId : undefined}
          className="rounded-lg border border-slate-200 px-4 pt-1 pb-3"
        >
          <legend className="px-1 text-sm font-semibold text-slate-900">
            대회 허용 언어
          </legend>
          <div className="flex flex-wrap gap-x-5 gap-y-1">
            {judgeLanguages.map((language) => (
              <label
                key={language}
                className="flex min-h-9 items-center gap-2 text-sm text-slate-700"
              >
                <input
                  type="checkbox"
                  name="allowed_languages"
                  value={language}
                  className="accent-[#6d5dfc]"
                  checked={value.includes(language)}
                  onChange={(event) => {
                    const checked = event.target.checked;
                    onChange(
                      judgeLanguages.filter((item) =>
                        item === language ? checked : value.includes(item),
                      ),
                    );
                  }}
                />
                {judgeLanguageLabel(language)}
              </label>
            ))}
          </div>
          {error && (
            <p id={errorId} className="mt-2 text-sm text-rose-700">
              {error}
            </p>
          )}
        </fieldset>
      )}
    </SettingsSection>
  );
}

function TextInput({
  disabled,
  helperText,
  label,
  maxLength,
  onChange,
  required,
  type = 'text',
  value,
}: {
  disabled?: boolean;
  helperText?: string;
  label: string;
  maxLength?: number;
  onChange: (value: string) => void;
  required?: boolean;
  type?: 'text' | 'email';
  value: string;
}) {
  const helpId = useId();
  return (
    <label className="grid gap-2 text-sm font-semibold text-slate-700">
      {label}
      <input
        aria-describedby={helperText ? helpId : undefined}
        className="h-11 rounded-lg border border-slate-200 px-3 text-sm font-medium text-slate-950 transition outline-none focus:border-indigo-400 focus:ring-4 focus:ring-indigo-100 disabled:bg-slate-50 disabled:text-slate-400"
        disabled={disabled}
        maxLength={maxLength}
        onChange={(event) => onChange(event.target.value)}
        required={required}
        type={type}
        value={value}
      />
      {helperText ? (
        <span
          id={helpId}
          className="text-xs leading-5 font-normal text-slate-600"
        >
          {helperText}
        </span>
      ) : null}
    </label>
  );
}

function DateInput({
  label,
  name,
  setForm,
  value,
}: {
  label: string;
  name: 'start_at' | 'end_at' | 'freeze_at';
  setForm: (
    updater: (prev: SettingsForm | null) => SettingsForm | null,
  ) => void;
  value: string;
}) {
  return (
    <label className="grid gap-2 text-sm font-semibold text-slate-700">
      {label}
      <input
        className="h-11 w-full min-w-0 rounded-lg border border-slate-200 px-3 text-sm font-medium text-slate-950 transition outline-none focus:border-indigo-400 focus:ring-4 focus:ring-indigo-100 disabled:cursor-not-allowed disabled:border-slate-200 disabled:bg-slate-100 disabled:text-slate-400"
        onChange={(event) =>
          setForm((prev) =>
            prev ? { ...prev, [name]: event.target.value } : prev,
          )
        }
        type="datetime-local"
        value={value}
      />
    </label>
  );
}

function AccessSelect({
  allowPublic,
  disabled,
  helperText,
  label,
  onChange,
  value,
}: {
  allowPublic: boolean;
  disabled?: boolean;
  helperText?: string;
  label: string;
  onChange: (value: ContestResourceAccess) => void;
  value: ContestResourceAccess;
}) {
  const helpId = useId();
  return (
    <label className="zoj-settings-access">
      {label}
      <Select
        aria-describedby={helperText ? helpId : undefined}
        className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-950 transition outline-none focus:border-indigo-400 focus:ring-4 focus:ring-indigo-100 disabled:bg-slate-100 disabled:text-slate-400"
        disabled={disabled}
        onChange={(event) =>
          onChange(event.target.value as ContestResourceAccess)
        }
        value={value}
      >
        {accessOptions
          .filter((option) => allowPublic || option.value !== 'public')
          .map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
      </Select>
      {helperText ? (
        <span
          id={helpId}
          className="text-xs leading-5 font-normal text-slate-600"
        >
          {helperText}
        </span>
      ) : null}
    </label>
  );
}

function QuickActions({
  currentStatus,
  disabled,
  onAction,
}: {
  currentStatus: string;
  disabled: boolean;
  onAction: (
    action:
      | 'start-now'
      | 'end-10'
      | 'end-30'
      | 'freeze-now'
      | 'freeze-30'
      | 'freeze-60',
  ) => void;
}) {
  const actions = [
    ['start-now', '지금 시작'],
    ['end-10', '지금부터 10분 뒤 종료'],
    ['end-30', '지금부터 30분 뒤 종료'],
    ['freeze-now', '지금 프리즈'],
    ['freeze-30', '지금부터 30분 뒤 프리즈'],
    ['freeze-60', '지금부터 60분 뒤 프리즈'],
  ] as const;

  return (
    <SettingsSection
      title="빠른 일정 변경"
      summary="지금 시작 · 종료 연장 · 프리즈 시간 조정"
      description="현재 시각을 기준으로 시작·프리즈·종료 시간을 빠르게 입력합니다."
      hint="버튼은 입력값만 바꿉니다. 화면 아래 ‘변경사항 저장’을 눌러야 실제 일정에 반영됩니다."
    >
      <span className="w-fit rounded-lg border border-indigo-100 bg-white px-3 py-1 text-xs font-medium text-indigo-700">
        선택한 상태: {contestStatusLabel(currentStatus)}
      </span>
      <div className="flex flex-wrap gap-2">
        {actions.map(([action, label]) => (
          <button
            className="h-9 rounded-lg border border-indigo-200 bg-white px-3 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-50 disabled:cursor-not-allowed disabled:opacity-50"
            key={action}
            disabled={disabled}
            onClick={() => onAction(action)}
            type="button"
          >
            {label}
          </button>
        ))}
      </div>
    </SettingsSection>
  );
}

function ErrorBox({ error, fallback }: { error: unknown; fallback: string }) {
  const message = error ? formatApiError(error, fallback) : fallback;
  if (!message) return null;
  return (
    <p className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
      {message}
    </p>
  );
}

function SettingsSection({
  title,
  summary,
  description,
  hint,
  disabled,
  children,
  defaultOpen = false,
}: {
  title: string;
  summary?: ReactNode;
  description?: ReactNode;
  hint?: ReactNode;
  disabled?: boolean;
  children: ReactNode;
  defaultOpen?: boolean;
}) {
  return (
    <details
      className="operator-settings-section"
      open={defaultOpen || undefined}
    >
      <summary>
        <span className="settings-section-heading">
          <strong>{title}</strong>
          {summary ? <span>{summary}</span> : null}
        </span>
        <span className="settings-section-chevron" aria-hidden="true">
          <InterfaceIcon name="chevronDown" />
        </span>
      </summary>
      <fieldset disabled={disabled} className="settings-section-body">
        <legend className="sr-only">{title}</legend>
        {description ? (
          <p className="text-sm leading-6 text-slate-600">{description}</p>
        ) : null}
        {children}
        {hint ? <p className="settings-section-hint">{hint}</p> : null}
      </fieldset>
    </details>
  );
}
