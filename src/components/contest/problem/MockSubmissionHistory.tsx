import { Fragment, useId } from 'react';
import { Link } from 'react-router-dom';
import ContestSubmissionResultBadge from '@/components/contest/submissions/ContestSubmissionResultBadge';
import { SubmissionCodeAccordion } from '@/components/contest/submissions/ContestSubmissionsTable';
import { submissionLanguageLabel } from '@/domains/submissionScoreboard/languageLabel';
import type { Submission } from '@/domains/submissionScoreboard/types';
import type { useMockSubmissionHistory } from '@/domains/submissionScoreboard/useMockSubmissionHistory';
import { formatDateTime } from '@/shared/lib/dateTime';
import { formatMemoryKb } from '@/shared/lib/formatters';
import PageNotice from '@/shared/ui/PageNotice';

const buttonClass =
  'rounded border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-50 disabled:text-slate-300';

export default function MockSubmissionHistory({
  history,
  loginPath,
  isSubmitting,
  canReuse = true,
  onReuse,
}: {
  history: ReturnType<typeof useMockSubmissionHistory>;
  loginPath: string;
  isSubmitting: boolean;
  canReuse?: boolean;
  onReuse: (submission: Submission) => void;
}) {
  const headingId = useId();
  const sourceId = useId();
  return (
    <section
      aria-labelledby={headingId}
      className="mt-4 overflow-hidden rounded border border-slate-200 bg-white"
    >
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-4 py-3">
        <h3 id={headingId} className="text-sm font-black text-slate-950">
          내 모의채점 기록
        </h3>
        {!history.accountRequired && (
          <button
            className={buttonClass}
            disabled={history.history.isFetching}
            onClick={() => void history.history.refetch()}
            type="button"
          >
            새로고침
          </button>
        )}
      </header>
      {history.accountRequired ? (
        <div className="px-4 py-4 text-sm leading-6 text-slate-600">
          <p>
            통합 로그인 후 실행한 모의채점 기록을 여기에서 다시 볼 수 있습니다.
          </p>
          <Link
            className="mt-2 inline-block font-bold text-indigo-600 underline underline-offset-4"
            to={loginPath}
          >
            통합 로그인
          </Link>
        </div>
      ) : (
        <>
          {history.history.isPending && (
            <div className="p-4">
              <PageNotice
                message="모의채점 기록을 불러오는 중입니다."
                status="loading"
              />
            </div>
          )}
          {history.history.isError && (
            <div className="p-4">
              <PageNotice
                message="모의채점 기록을 불러오지 못했습니다."
                status="error"
              />
            </div>
          )}
          {!history.history.isPending &&
            !history.history.isError &&
            !history.rows.length && (
              <p className="px-4 py-5 text-sm text-slate-500">
                아직 이 문제의 모의채점 기록이 없습니다.
              </p>
            )}
          <ul className="divide-y divide-slate-100">
            {history.rows.map((row) => {
              const open = history.selectedId === row.submission_id;
              return (
                <li key={row.submission_id}>
                  <div className="grid min-w-0 gap-3 px-4 py-4 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold text-slate-700">
                        {submissionLanguageLabel(row)}
                      </span>
                      <time
                        className="text-slate-500"
                        dateTime={row.submitted_at}
                      >
                        {formatDateTime(row.submitted_at)}
                      </time>
                    </div>
                    <div className="flex min-w-0 flex-wrap items-start justify-between gap-3">
                      <ContestSubmissionResultBadge
                        submission={row}
                        status={row.status}
                      />
                      <button
                        aria-controls={`${sourceId}-${row.submission_id}`}
                        aria-expanded={open}
                        className={buttonClass}
                        onClick={() => history.select(row.submission_id)}
                        type="button"
                      >
                        {open ? '코드 닫기' : '코드 보기'}
                      </button>
                    </div>
                    <p className="flex flex-wrap gap-x-4 gap-y-1 text-slate-500">
                      <span>
                        시간{' '}
                        {row.runtime_ms == null
                          ? '-'
                          : `${row.runtime_ms.toLocaleString('ko-KR')} ms`}
                      </span>
                      <span>메모리 {formatMemoryKb(row.memory_kb)}</span>
                    </p>
                  </div>
                  {open && (
                    <div id={`${sourceId}-${row.submission_id}`}>
                      {history.source.isPending && (
                        <div className="p-4">
                          <PageNotice
                            message="코드를 불러오는 중입니다."
                            status="loading"
                          />
                        </div>
                      )}
                      {history.source.isError && (
                        <div className="p-4">
                          <PageNotice
                            message="코드를 불러오지 못했습니다."
                            status="error"
                          />
                          <button
                            className={`${buttonClass} mt-3`}
                            onClick={() => void history.source.refetch()}
                            type="button"
                          >
                            다시 시도
                          </button>
                        </div>
                      )}
                      {history.selected &&
                        typeof history.selected.source_code === 'string' && (
                          <Fragment>
                            <SubmissionCodeAccordion
                              submission={history.selected}
                              sourceCode={history.selected.source_code}
                            />
                            {canReuse && (
                              <div className="border-t border-slate-100 px-4 py-3">
                                <button
                                  className={buttonClass}
                                  disabled={isSubmitting}
                                  onClick={() => onReuse(history.selected!)}
                                  type="button"
                                >
                                  편집기에 불러오기
                                </button>
                                <p className="mt-2 text-xs leading-5 text-slate-500">
                                  현재 초안을 이 코드로 바꿉니다. 이전 채점
                                  기록은 유지됩니다.
                                </p>
                              </div>
                            )}
                          </Fragment>
                        )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
          {(history.rows.length > 0 || history.hasPrevious) && (
            <nav
              aria-label="모의채점 기록 페이지"
              className="flex items-center justify-between gap-3 border-t border-slate-100 px-4 py-3 text-xs text-slate-500"
            >
              <span>{history.pageIndex + 1}페이지</span>
              <div className="flex gap-2">
                <button
                  className={buttonClass}
                  disabled={!history.hasPrevious || history.history.isFetching}
                  onClick={history.previous}
                  type="button"
                >
                  이전
                </button>
                <button
                  className={buttonClass}
                  disabled={!history.hasNext || history.history.isFetching}
                  onClick={() => void history.next()}
                  type="button"
                >
                  다음
                </button>
              </div>
            </nav>
          )}
        </>
      )}
    </section>
  );
}
