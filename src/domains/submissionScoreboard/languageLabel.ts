import { languageProfile, languageLabel } from '../../shared/judgeCatalog.ts';

const historicalLabels: Record<string, string> = {
  c17: 'c17(이전)',
  java17: 'java17(이전)',
  python3: 'python3(이전)',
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
