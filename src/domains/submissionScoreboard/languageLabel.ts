import { languageProfile, languageLabel } from '../../shared/judgeCatalog.ts';

const historicalLabels: Record<string, string> = {
  c17: 'C17 (이전 환경)',
  java17: 'Java 17 (이전 환경)',
  python3: 'Python (이전 환경)',
};
export function judgeLanguageLabel(language: string) {
  return (
    languageProfile(language)?.label ?? historicalLabels[language] ?? language
  );
}

export function submissionLanguageLabel(record: {
  language: string;
  legacy_language?: boolean;
}) {
  return languageLabel(record.language, Boolean(record.legacy_language));
}
