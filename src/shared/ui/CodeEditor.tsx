import { useWorkspaceFontSize } from '@zoj/problem-workspace-ui';
import { Suspense, lazy, useMemo, useRef, useState } from 'react';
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
};

export default function CodeEditor({
  value,
  language,
  onChange,
  disabled = false,
  height = 320,
}: CodeEditorProps) {
  const { fontSize } = useWorkspaceFontSize('editor');
  const editorFontSize = fontSize ?? 14;
  const oversized = useMemo(
    () => Boolean(checkSubmissionSource(value)),
    [value],
  );
  const [rejected, setRejected] = useState(false);
  const restoring = useRef(false);
  const editorRef = useRef<{ setValue: (value: string) => void } | null>(null);
  const editorHeight = typeof height === 'number' ? `${height}px` : height;

  return (
    <div className="overflow-hidden rounded-md border border-slate-800 bg-slate-950 shadow-inner">
      {(oversized || rejected) && (
        <p role="status" className="p-3 text-xs text-amber-200">
          {SOURCE_LIMIT_MESSAGE} 원본 내용은 변경하지 않았습니다.
        </p>
      )}
      {oversized ? (
        <textarea
          aria-label="제출 소스 코드"
          className="w-full resize-y p-4 font-mono text-xs text-slate-100"
          disabled={disabled}
          style={{
            height: editorHeight,
            fontSize: editorFontSize,
            lineHeight: `${Math.round((editorFontSize * 22) / 14)}px`,
          }}
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
      ) : (
        <Suspense
          fallback={
            <div
              className="flex items-center justify-center text-sm font-semibold text-slate-400"
              style={{ height: editorHeight }}
            >
              코드 에디터를 불러오는 중입니다.
            </div>
          }
        >
          <MonacoEditor
            height={editorHeight}
            language={editorLanguageForJudgeLanguage(language)}
            onMount={(editor) => {
              editorRef.current = editor;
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
            theme="vs-dark"
            value={value}
          />
        </Suspense>
      )}
    </div>
  );
}
