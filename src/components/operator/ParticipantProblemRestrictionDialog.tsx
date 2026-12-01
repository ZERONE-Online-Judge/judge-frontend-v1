import { useId, useState } from 'react';
import type { ParticipantAccessTarget } from './ParticipantAccessDialog';
import {
  effectiveParticipantProblemRestriction,
  participantProblemRestrictionLabels,
  type ParticipantProblemRestriction,
} from '@/domains/teamParticipation/restrictions';
import { formatApiError } from '@/shared/api/errors';
import { useFrontendUpdateBlocker } from '@/shared/hooks/useFrontendUpdateBlocker';
import ModalDialog, { ModalButton } from '@/shared/ui/ModalDialog';

const restrictionOptions = [
  { value: 'none', description: '이 대상에 지정된 문제 제한을 해제합니다.' },
  {
    value: 'submit_only',
    description: '문제를 열람할 수 있고 새 답안 제출만 제한됩니다.',
  },
  {
    value: 'view_and_submit',
    description: '문제집과 문제 열람 및 새 답안 제출이 제한됩니다.',
  },
] as const;

export default function ParticipantProblemRestrictionDialog({
  target,
  pending,
  error,
  onClose,
  onConfirm,
}: {
  target: ParticipantAccessTarget;
  pending: boolean;
  error: unknown;
  onClose: () => void;
  onConfirm: (restriction: ParticipantProblemRestriction) => void;
}) {
  const formId = useId();
  const { team, member } = target;
  const current = (member ?? team).problem_restriction ?? 'none';
  const [selection, setSelection] =
    useState<ParticipantProblemRestriction>(current);
  const teamRestriction = team.problem_restriction ?? 'none';
  const applied = member
    ? effectiveParticipantProblemRestriction(teamRestriction, selection)
    : selection;
  const individualCount = team.members.filter(
    (item) => (item.problem_restriction ?? 'none') !== 'none',
  ).length;
  useFrontendUpdateBlocker(true);

  function close() {
    if (!pending) onClose();
  }

  return (
    <ModalDialog
      title={member ? '개인 문제 제한' : '팀 전체 문제 제한'}
      description="설정한 제한은 대회 종료까지 적용됩니다. 종료 후에는 대회의 자료 공개 설정을 따릅니다."
      size="md"
      onClose={close}
      closeOnBackdrop={!pending}
      footer={
        <>
          <ModalButton disabled={pending} onClick={close}>
            취소
          </ModalButton>
          <ModalButton
            type="submit"
            form={formId}
            disabled={pending || selection === current}
            tone="primary"
          >
            {pending ? '저장 중…' : '저장'}
          </ModalButton>
        </>
      }
    >
      <form
        id={formId}
        className="grid min-w-0 gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (!pending && selection !== current) onConfirm(selection);
        }}
      >
        <div className="min-w-0 rounded-xl border border-slate-200 bg-slate-50 p-4">
          <p className="zoj-break-anywhere text-xs font-semibold text-slate-500">
            {member
              ? `개인 · ${team.team_name}`
              : `팀 전체 · ${team.members.length}명`}
          </p>
          <p className="zoj-break-anywhere mt-1 font-semibold text-slate-950">
            {member?.name ?? team.team_name}
          </p>
          {member ? (
            <p className="zoj-break-anywhere text-sm text-slate-600">
              {member.email}
            </p>
          ) : null}
        </div>
        <fieldset className="grid min-w-0 gap-2" disabled={pending}>
          <legend className="mb-2 text-sm font-semibold text-slate-900">
            문제 이용 범위
          </legend>
          {restrictionOptions.map(({ value, description }) => (
            <label
              key={value}
              className={`flex cursor-pointer items-start gap-3 rounded-xl border px-4 py-3 ${selection === value ? 'border-indigo-300 bg-indigo-50' : 'border-slate-200 hover:bg-slate-50'}`}
            >
              <input
                type="radio"
                className="mt-1 h-4 w-4 shrink-0 accent-indigo-600"
                name="participant-problem-restriction"
                value={value}
                checked={selection === value}
                onChange={() => setSelection(value)}
              />
              <span className="grid min-w-0 gap-1">
                <span className="text-sm font-semibold text-slate-900">
                  {participantProblemRestrictionLabels[value]}
                </span>
                <span className="text-sm leading-5 text-slate-600">
                  {description}
                </span>
              </span>
            </label>
          ))}
        </fieldset>
        {member && teamRestriction !== 'none' ? (
          <p className="rounded-lg bg-amber-50 p-3 text-sm leading-6 text-amber-800">
            팀에{' '}
            <strong>
              {participantProblemRestrictionLabels[teamRestriction]}
            </strong>
            이 설정되어 있습니다. 저장 후 이 팀원의 대회 중 적용 범위는{' '}
            <strong>{participantProblemRestrictionLabels[applied]}</strong>
            입니다.
          </p>
        ) : !member && individualCount > 0 ? (
          <p className="rounded-lg bg-slate-50 p-3 text-sm leading-6 text-slate-600">
            대회 중에는 개인 제한이 설정된 {individualCount}명에게 팀 설정과
            개인 설정 중 더 엄격한 제한이 적용됩니다.
          </p>
        ) : null}
        {error ? (
          <p role="alert" className="text-sm leading-6 text-rose-700">
            {formatApiError(error, '문제 제한을 저장하지 못했습니다')}
          </p>
        ) : null}
      </form>
    </ModalDialog>
  );
}
