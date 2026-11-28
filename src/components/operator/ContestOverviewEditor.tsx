import { useDeferredValue } from 'react';
import ContestIntroduction from '@/components/contest/ContestIntroduction';

export default function ContestOverviewEditor({
  value,
  onChange,
  disabled,
  showPreview = true,
}: {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  showPreview?: boolean;
}) {
  const preview = useDeferredValue(showPreview ? value : '');
  return (
    <div
      className={showPreview ? 'grid min-w-0 gap-3 xl:grid-cols-2' : 'min-w-0'}
    >
      <label className="grid min-w-0 gap-2 text-sm font-semibold text-slate-700">
        대회 소개 본문
        <textarea
          className="min-h-36 w-full resize-y rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm leading-6 font-normal text-slate-900 outline-none focus:border-indigo-400 focus:ring-3 focus:ring-indigo-100 disabled:bg-slate-50 disabled:text-slate-500"
          disabled={disabled}
          placeholder="대회 소개를 입력하세요."
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
      </label>
      {showPreview && (
        <section
          aria-label="대회 소개 미리보기"
          className="min-w-0 rounded-lg border border-slate-200 bg-white p-4 text-slate-800"
        >
          <h3 className="mb-3 text-sm font-semibold text-slate-700">
            미리보기
          </h3>
          {preview.trim() ? (
            <ContestIntroduction value={preview} />
          ) : (
            <p className="text-sm text-slate-500">
              본문을 입력하면 여기에 표시됩니다.
            </p>
          )}
        </section>
      )}
    </div>
  );
}
