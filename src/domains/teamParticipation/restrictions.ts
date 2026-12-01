import { createContext } from 'react';

export type ParticipantProblemRestriction =
  | 'none'
  | 'submit_only'
  | 'view_and_submit';

export const participantProblemRestrictionLabels = {
  none: '제한 없음',
  submit_only: '제출만 제한',
  view_and_submit: '열람·제출 제한',
} satisfies Record<ParticipantProblemRestriction, string>;

export const problemViewRestrictedMessage =
  '이 대회에서 문제 열람과 제출이 제한되었습니다.';
export const problemSubmissionRestrictedMessage =
  '이 대회에서 코드 제출이 제한되었습니다.';

export const ParticipantProblemRestrictionContext = createContext<
  ParticipantProblemRestriction | undefined
>(undefined);

export function effectiveParticipantProblemRestriction(
  team?: ParticipantProblemRestriction | null,
  member?: ParticipantProblemRestriction | null,
): ParticipantProblemRestriction {
  if (team === 'view_and_submit' || member === 'view_and_submit')
    return 'view_and_submit';
  if (team === 'submit_only' || member === 'submit_only') return 'submit_only';
  return 'none';
}
