import {
  ACTIVE_LANGUAGE_IDS,
  isActiveLanguage,
} from '../../shared/judgeCatalog.ts';
import type { JudgeLanguage } from '@/domains/submissionScoreboard/types';

export const judgeLanguages: JudgeLanguage[] = [...ACTIVE_LANGUAGE_IDS];

const LAST_JUDGE_LANGUAGE_KEY = 'zoj.lastJudgeLanguage';
const DEFAULT_JUDGE_LANGUAGE: JudgeLanguage = 'cpp17';

export function isJudgeLanguage(value?: string | null): value is JudgeLanguage {
  return isActiveLanguage(value);
}

function permitsLanguage(
  allowed: readonly JudgeLanguage[] | null | undefined,
  language: JudgeLanguage,
) {
  return allowed == null || allowed.includes(language);
}

export function contestJudgeLanguages(
  allowed?: readonly JudgeLanguage[] | null,
) {
  return judgeLanguages.filter((language) =>
    permitsLanguage(allowed, language),
  );
}

export function effectiveJudgeLanguages(
  contestAllowed?: readonly JudgeLanguage[] | null,
  problemAllowed?: readonly JudgeLanguage[] | null,
) {
  return contestJudgeLanguages(contestAllowed).filter((language) =>
    permitsLanguage(problemAllowed, language),
  );
}

export function loadLastJudgeLanguage(): JudgeLanguage {
  if (typeof window === 'undefined') return DEFAULT_JUDGE_LANGUAGE;

  try {
    const value = window.localStorage.getItem(LAST_JUDGE_LANGUAGE_KEY);
    return isJudgeLanguage(value) ? value : DEFAULT_JUDGE_LANGUAGE;
  } catch {
    return DEFAULT_JUDGE_LANGUAGE;
  }
}

export function saveLastJudgeLanguage(language: JudgeLanguage) {
  if (typeof window === 'undefined') return;

  try {
    window.localStorage.setItem(LAST_JUDGE_LANGUAGE_KEY, language);
  } catch {
    // The active page can still remember a choice when storage is blocked.
  }
}

/** Keep a viewed receipt's language until the author makes a valid new choice. */
export function submissionSourceLanguage(
  original: string,
  selected: JudgeLanguage | undefined,
  allowed: readonly JudgeLanguage[],
  fallback: JudgeLanguage,
) {
  const known = isJudgeLanguage(original);
  const language = selected ?? (known ? original : fallback);
  const requiresSelection =
    !allowed.includes(language) || (!known && selected === undefined);
  return {
    language,
    requiresSelection,
    editorLanguage: !known && selected === undefined ? original : language,
  };
}
