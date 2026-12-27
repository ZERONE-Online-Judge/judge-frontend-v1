import {
  useAccountEditorPreference,
  useEditorTheme,
} from '@zoj/code-editor/theme';
import { useSessionStore } from '@/domains/identityAccess/sessionStore';
import { centralSsoOrigin } from '@/shared/lib/loginRedirect';
import { useWorkspaceFontSize } from '@zoj/problem-workspace-ui';
import { Suspense, lazy, useId, useMemo, useRef, useState } from 'react';
import {
  EditorFallbackBoundary,
  LanguageServiceStatus,
  useLanguageService,
  useEditorActivation,
  useEditorOverflowWidgets,
  type LanguageServiceBinding,
} from '@zoj/code-editor';
import { editorLanguageForJudgeLanguage } from '@/domains/problemManagement/document';
import {
  checkSubmissionSource,
  SOURCE_LIMIT_MESSAGE,
} from '@/domains/submissionScoreboard/sourceLimits';

const MonacoEditor = lazy(() => import('./LocalMonacoEditor'));

type CodeEditorProps = {
  value: string;
  language: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  height?: number | string;
  languageService?: LanguageServiceBinding;
};

export default function CodeEditor({
  value,
  language,
  onChange,
  disabled = false,
  height = 320,
  languageService,
}: CodeEditorProps) {
  const accountId = useSessionStore(
    (state) => state.generalSession?.account.account_id,
  );
  const preference = useAccountEditorPreference(centralSsoOrigin(), accountId);
  const theme = useEditorTheme(preference);
  const editorId = useId();
  const { setElement, active: editorActive } = useEditorActivation();
  const overflowWidgetsDomNode = useEditorOverflowWidgets(theme.base);
  const { fontSize } = useWorkspaceFontSize('editor');
  const editorFontSize = fontSize ?? 14;
  const oversized = useMemo(
    () => Boolean(checkSubmissionSource(value)),
    [value],
  );
  const service = useLanguageService(
    oversized || !editorActive ? undefined : languageService,
  );
  const modelPath = languageService
    ? `inmemory://zoj-editor/${encodeURIComponent(editorId)}/${encodeURIComponent(languageService.identity)}/${encodeURIComponent(languageService.contextKey)}/source`
    : undefined;
  const [rejected, setRejected] = useState(false);
  const restoring = useRef(false);
  const editorRef = useRef<{ setValue: (value: string) => void } | null>(null);
  const editorHeight = typeof height === 'number' ? `${height}px` : height;

  return (
    <div
      ref={setElement}
      className="overflow-hidden rounded-md border shadow-inner"
      style={{
        ...theme.surface,
        borderColor:
          theme.surface.colorScheme === 'light' ? '#dce0eb' : '#30344b',
      }}
    >
      {(oversized || rejected) && (
        <p role="status" className="p-3 text-xs">
          {SOURCE_LIMIT_MESSAGE} 원본 내용은 변경하지 않았습니다.
        </p>
      )}
      {oversized ? (
        <textarea
          aria-label="제출 소스 코드"
          className="w-full resize-y p-4 font-mono text-xs"
          disabled={disabled}
          style={{
            ...theme.surface,
            height: editorHeight,
            fontSize: editorFontSize,
            lineHeight: `${Math.round((editorFontSize * 22) / 14)}px`,
          }}
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
      ) : !editorActive || !overflowWidgetsDomNode ? (
        <div style={{ height: editorHeight }} aria-label="코드 편집기 준비" />
      ) : (
        <EditorFallbackBoundary
          onUnavailable={service.onUnavailable}
          fallback={
            <div>
              <p role="status" className="p-3 text-xs">
                기본 편집기로 계속 작성할 수 있습니다.
              </p>
              <textarea
                aria-label="제출 소스 코드"
                value={value}
                disabled={disabled}
                onChange={(event) => onChange(event.target.value)}
                className="w-full p-4 font-mono"
                style={{
                  ...theme.surface,
                  height: editorHeight,
                  fontSize: editorFontSize,
                }}
              />
            </div>
          }
        >
          <Suspense
            fallback={
              <div
                className="flex items-center justify-center text-sm font-semibold"
                style={{ height: editorHeight }}
              >
                코드 에디터를 불러오는 중입니다.
              </div>
            }
          >
            <MonacoEditor
              height={editorHeight}
              language={editorLanguageForJudgeLanguage(language)}
              path={modelPath}
              onMount={(editor, monaco) => {
                editorRef.current = editor;
                service.onMount(editor, monaco);
              }}
              onChange={(nextValue) => {
                if (restoring.current) return;
                const next = nextValue ?? '';
                if (checkSubmissionSource(next)) {
                  setRejected(true);
                  restoring.current = true;
                  editorRef.current?.setValue(value);
                  restoring.current = false;
                  return;
                }
                setRejected(false);
                onChange(next);
              }}
              options={{
                automaticLayout: true,
                'semanticHighlighting.enabled': true,
                fixedOverflowWidgets: true,
                overflowWidgetsDomNode,
                snippetSuggestions: 'none',
                suggest: { showSnippets: false },
                bracketPairColorization: { enabled: true },
                cursorBlinking: 'smooth',
                detectIndentation: false,
                fontSize: editorFontSize,
                fontFamily:
                  'JetBrains Mono, Fira Code, Consolas, Menlo, Monaco, monospace',
                guides: {
                  bracketPairs: true,
                  indentation: true,
                },
                insertSpaces: true,
                lineHeight: Math.round((editorFontSize * 22) / 14),
                minimap: { enabled: false },
                overviewRulerBorder: false,
                padding: { top: 14, bottom: 14 },
                readOnly: disabled,
                renderLineHighlight: 'all',
                renderWhitespace: 'selection',
                scrollBeyondLastLine: false,
                smoothScrolling: true,
                tabSize: 4,
                wordWrap: 'off',
                largeFileOptimizations: true,
                maxTokenizationLineLength: 2000,
                stopRenderingLineAfter: 4000,
              }}
              theme={theme.name}
              value={value}
            />
          </Suspense>
        </EditorFallbackBoundary>
      )}
      <LanguageServiceStatus status={service.status} onRetry={service.retry} />
    </div>
  );
}
