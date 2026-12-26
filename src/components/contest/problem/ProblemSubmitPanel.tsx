import { SampleRunButton, type SampleRunner } from '@zoj/problem-workspace-ui';
import {
  contestEditorTools,
  type ContestEditorTools,
} from '@/domains/contestAdministration/editorTools';
import {
  LanguageServiceSwitch,
  SubmissionTemplateControl,
  type LanguageServiceBinding,
} from '@zoj/code-editor';
import {
  ResizableEditor,
  SubmitPinSwitch,
  WorkspaceFontSizeControl,
} from '@zoj/problem-workspace-ui';
import '@zoj/problem-workspace-ui/styles.css';
import { languageProfile } from '../../../shared/judgeCatalog.ts';
import Select from '@/shared/ui/Select';
import ModalDialog, { ModalButton } from '@/shared/ui/ModalDialog';
import { type ReactNode, useRef, useState } from 'react';
import CodeEditor from '@/shared/ui/CodeEditor';
import PageNotice from '@/shared/ui/PageNotice';
import { useFrontendUpdateBlocker } from '@/shared/hooks/useFrontendUpdateBlocker';
import { judgeLanguageLabel } from '@/domains/submissionScoreboard/languageLabel';
import { judgeLanguages } from '@/domains/submissionScoreboard/languagePreference';
import type { JudgeLanguage } from '@/domains/submissionScoreboard/types';
import {
  inspectSubmissionEntryPoint,
  type SubmissionEntryPointCheck,
} from '@/domains/submissionScoreboard/submissionEntryPoint';
import SubmissionEntryPointDialog from '@/components/contest/problem/SubmissionEntryPointDialog';
import SubmissionHeaderCaseDialog from '@/components/contest/problem/SubmissionHeaderCaseDialog';
import {
  inspectStandardLibraryCase,
  type StandardLibraryCaseIssue,
} from '@/shared/lib/standardLibraryCase';

type SubmissionCheck =
  | {
      kind: 'entry-point';
      value: SubmissionEntryPointCheck;
      libraryIssues: StandardLibraryCaseIssue[];
    }
  | { kind: 'header-case'; issues: StandardLibraryCaseIssue[] };

type ProblemSubmitPanelProps = {
  allowedLanguages?: JudgeLanguage[];
  editorTools?: ContestEditorTools;
  languageService?: LanguageServiceBinding;
  problemCode?: string;
  problemTitle?: string;
  submissionContextKey?: string;
  language: JudgeLanguage;
  sourceCode: string;
  isSubmitting: boolean;
  message: string;
  messageStatus: 'idle' | 'loading' | 'ready' | 'error';
  onLanguageChange: (language: JudgeLanguage) => void;
  onSourceCodeChange: (sourceCode: string) => void;
  sampleRunner?: SampleRunner;
  onSubmit: () => void;
  canSubmit?: boolean;
  languageSelectionRequired?: boolean;
  editorLanguage?: string;
  editorHeight?: number | string;
  layout?: 'side' | 'standalone';
  title?: string;
  submitLabel?: string;
  submittingLabel?: string;
  footer?: ReactNode;
};

export default function ProblemSubmitPanel({
  allowedLanguages,
  editorTools,
  languageService,
  problemCode,
  problemTitle,
  submissionContextKey,
  language,
  sourceCode,
  isSubmitting,
  message,
  messageStatus,
  onLanguageChange,
  onSourceCodeChange,
  sampleRunner,
  onSubmit,
  canSubmit = true,
  languageSelectionRequired = false,
  editorLanguage,
  editorHeight = 'clamp(280px, 52dvh, 560px)',
  layout = 'side',
  title = '코드 제출',
  submitLabel = '제출하기',
  submittingLabel = '제출 중',
  footer,
}: ProblemSubmitPanelProps) {
  const tools = contestEditorTools(editorTools);
  const [confirmation, setConfirmation] = useState<{
    language: JudgeLanguage;
    sourceCode: string;
    context: string;
    allowed: string;
    check: SubmissionCheck;
  } | null>(null);
  const submitLock = useRef(false);
  const context = JSON.stringify([
    submissionContextKey ?? '',
    problemCode ?? '',
    problemTitle ?? '',
    title,
    submitLabel,
  ]);
  const allowed = allowedLanguages
    ? [...new Set(allowedLanguages)].sort().join(',')
    : '*';
  const languageOptions = allowedLanguages
    ? judgeLanguages.filter((option) => allowedLanguages.includes(option))
    : judgeLanguages;
  const hasLanguageOptions = languageOptions.length > 0;
  const languageAllowed =
    !languageSelectionRequired && languageOptions.includes(language);
  const submitDisabled =
    isSubmitting || !sourceCode.trim() || !canSubmit || !languageAllowed;
  const confirmationCurrent = Boolean(
    confirmation &&
    confirmation.language === language &&
    confirmation.sourceCode === sourceCode &&
    confirmation.context === context &&
    confirmation.allowed === allowed &&
    !submitDisabled,
  );
  useFrontendUpdateBlocker(Boolean(sourceCode) || confirmationCurrent);
  useFrontendUpdateBlocker(isSubmitting, 'operation');
  // Discard the exact snapshot as soon as any submission input changes. A
  // later edit back to the same text must not revive an earlier confirmation.
  if (confirmation && !confirmationCurrent) setConfirmation(null);
  function sendSubmission() {
    if (submitDisabled || submitLock.current) return;
    submitLock.current = true;
    // Guard duplicate clicks in the same event batch. Ongoing requests use
    // isSubmitting; a completed failure must allow an immediate explicit retry.
    queueMicrotask(() => {
      submitLock.current = false;
    });
    setConfirmation(null);
    onSubmit();
  }

  function requestSubmission() {
    if (submitDisabled || submitLock.current) return;
    const check = inspectSubmissionEntryPoint(language, sourceCode);
    const issues = inspectStandardLibraryCase(language, sourceCode);
    const snapshot = { language, sourceCode, context, allowed };
    if (check && check.issues.length > 0) {
      setConfirmation({
        ...snapshot,
        check: { kind: 'entry-point', value: check, libraryIssues: issues },
      });
    } else if (issues.length) {
      setConfirmation({ ...snapshot, check: { kind: 'header-case', issues } });
    } else {
      sendSubmission();
    }
  }

  function confirmEntryPoint() {
    if (
      !confirmationCurrent ||
      !confirmation ||
      confirmation.check.kind !== 'entry-point'
    )
      return;
    const issues = confirmation.check.libraryIssues;
    if (issues.length) {
      // Continue with the same exact source/language snapshot, never bypass
      // another finding or recompute against a later edited source.
      setConfirmation({
        ...confirmation,
        check: { kind: 'header-case', issues },
      });
    } else {
      sendSubmission();
    }
  }

  const panelClassName =
    layout === 'standalone'
      ? 'bg-slate-50 px-4 py-5 sm:px-7 sm:py-7'
      : 'border-t border-slate-200 bg-slate-50 px-4 py-5 sm:px-5 sm:py-7 xl:border-t-0 xl:border-l';
  const headingProblemLabel =
    problemCode || problemTitle
      ? ` - ${problemCode ? `${problemCode}. ` : ''}${problemTitle ?? ''}`
      : '';

  return (
    <aside className={`zoj-problem-submit min-w-0 ${panelClassName}`}>
      <div className="zoj-editor-heading">
        <h2 className="text-lg font-semibold tracking-tight break-words text-slate-900">
          {title}
          {headingProblemLabel}
        </h2>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          {layout === 'side' && (
            <SubmitPinSwitch storageKey="zoj.contest.pinSubmit.v1" />
          )}
          {(languageService || !tools.lspEnabled) && (
            <LanguageServiceSwitch blockedByContest={!tools.lspEnabled} />
          )}
          <WorkspaceFontSizeControl target="editor" SelectComponent={Select} />
        </div>
      </div>

      <label className="mt-6 grid gap-2">
        <span className="text-xs font-medium text-slate-500">제출 언어</span>
        <span className="relative block">
          <Select
            aria-label="제출 언어"
            className="h-11 w-full min-w-0 appearance-none rounded-lg border border-slate-200 bg-white px-5 pr-11 text-sm font-bold text-slate-700 transition outline-none focus:border-[#6d5dfc] focus:ring-2 focus:ring-[#6d5dfc]/15 disabled:bg-slate-100"
            disabled={isSubmitting || !hasLanguageOptions}
            onChange={(event) =>
              onLanguageChange(event.target.value as JudgeLanguage)
            }
            value={languageAllowed ? language : ''}
          >
            {!hasLanguageOptions && <option value="">허용한 언어 없음</option>}
            {hasLanguageOptions && !languageAllowed && (
              <option value="" disabled>
                언어를 선택해 주세요
              </option>
            )}
            {languageOptions.map((option) => (
              <option key={option} value={option}>
                {judgeLanguageLabel(option)}
              </option>
            ))}
          </Select>
        </span>
      </label>

      {!hasLanguageOptions && (
        <p className="mt-3 text-xs leading-5 text-slate-600" role="status">
          대회와 문제에서 공통으로 허용한 제출 언어가 없습니다.
        </p>
      )}

      {languageAllowed &&
      ['java', 'kotlin'].includes(
        languageProfile(language)?.monacoLanguage ?? '',
      ) ? (
        <p className="mt-3 rounded-lg border border-indigo-100 bg-indigo-50 px-3 py-2 text-xs leading-5 text-indigo-900">
          {language === 'java25' ? (
            <>
              파일 이름은 <strong className="font-mono">Main.java</strong>
              입니다. class Main 또는 최상위 void main(...)을 사용할 수
              있습니다.
            </>
          ) : languageProfile(language)?.monacoLanguage === 'java' ? (
            <>
              클래스 이름은 <strong className="font-mono">Main</strong>, 메인
              메서드 이름은 <strong className="font-mono">main</strong>으로
              해주세요.
            </>
          ) : (
            <>
              메인 함수 이름은 <strong className="font-mono">main</strong>으로
              해주세요.
            </>
          )}
        </p>
      ) : null}

      <SubmissionTemplateControl
        allowedKinds={tools.templateKinds}
        profileId={language}
        value={sourceCode}
        disabled={isSubmitting || !languageAllowed}
        contextKey={context}
        identityKey={languageService?.identity}
        SelectComponent={Select}
        ModalComponent={ModalDialog}
        ButtonComponent={ModalButton}
        onChange={onSourceCodeChange}
      />

      <ResizableEditor
        className="mt-3 min-w-0"
        disabled={isSubmitting}
        initialHeight={editorHeight}
      >
        {(height) => (
          <CodeEditor
            languageService={tools.lspEnabled ? languageService : undefined}
            disabled={isSubmitting || !languageAllowed}
            height={height}
            language={
              editorLanguage ?? (languageAllowed ? language : 'plaintext')
            }
            onChange={onSourceCodeChange}
            value={sourceCode}
          />
        )}
      </ResizableEditor>

      <button
        className="zoj-submit-primary mt-4 flex h-11 w-full items-center justify-center rounded bg-[#6d5dfc] px-5 text-sm font-black text-white transition hover:bg-[#5b4be6] disabled:bg-slate-300"
        disabled={submitDisabled}
        onClick={requestSubmission}
        type="button"
      >
        {isSubmitting ? submittingLabel : submitLabel}
      </button>
      {sampleRunner && (
        <SampleRunButton
          key={submissionContextKey}
          runner={sampleRunner}
          onSubmit={requestSubmission}
          submitLabel={submitLabel}
          Dialog={ModalDialog}
          language={languageProfile(language)?.label ?? language}
          source={sourceCode}
          disabled={submitDisabled}
        />
      )}

      <div className="mt-4">
        <PageNotice message={message} status={messageStatus} />
      </div>
      {footer ? <div className="mt-4">{footer}</div> : null}
      {confirmation &&
      confirmationCurrent &&
      confirmation.check.kind === 'entry-point' ? (
        <SubmissionEntryPointDialog
          check={confirmation.check.value}
          onClose={() => setConfirmation(null)}
          onConfirm={confirmEntryPoint}
        />
      ) : null}
      {confirmation &&
      confirmationCurrent &&
      confirmation.check.kind === 'header-case' ? (
        <SubmissionHeaderCaseDialog
          language={
            ({ c: 'C', cpp: 'C++' } as Record<string, string>)[
              languageProfile(confirmation.language)?.monacoLanguage ?? ''
            ] ??
            languageProfile(confirmation.language)?.label ??
            confirmation.language
          }
          issues={confirmation.check.issues}
          onClose={() => setConfirmation(null)}
          onConfirm={() => {
            if (confirmationCurrent) sendSubmission();
          }}
        />
      ) : null}
    </aside>
  );
}
