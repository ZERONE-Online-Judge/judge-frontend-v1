import { useId, useState, type PointerEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import { getOperatorSubmissionTimeline } from '@/domains/submissionScoreboard/api';
import type {
  Submission,
  SubmissionTimeline,
} from '@/domains/submissionScoreboard/types';
import { isSubmissionPending } from '@/domains/submissionScoreboard/status';
import { tokenQueryIdentity } from '@/domains/identityAccess/queryIdentity';
import { isApiClientError } from '@/shared/api/errors';
import useDocumentVisibility from '@/shared/hooks/useDocumentVisibility';

const clock = new Intl.DateTimeFormat('ko-KR', {
  timeZone: 'Asia/Seoul',
  hourCycle: 'h23',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  fractionalSecondDigits: 3,
});
const day = new Intl.DateTimeFormat('ko-KR', {
  timeZone: 'Asia/Seoul',
  dateStyle: 'medium',
});

function elapsed(seconds: number) {
  const ms = Math.max(0, Math.round(seconds * 1000));
  return ms < 1000
    ? ms + 'ms'
    : (ms / 1000).toLocaleString('ko-KR', { maximumFractionDigits: 3 }) + '초';
}

function ProgressChart({ data }: { data: SubmissionTimeline }) {
  const gradient = useId();
  const [cursor, setCursor] = useState<number | null>(null);
  const { total, current, judging_at: start, finished_at: end } = data;
  const points = [...data.points];
  // A final report may end the run between two scheduled progress samples.
  if (end != null && current != null && current > (points.at(-1)?.current ?? 0))
    points.push({ at: end, current });
  if (!total || start == null || !points.length) {
    return (
      <p className="my-auto py-5 text-center text-sm text-slate-500">
        {end == null
          ? '테스트 진행을 기다리고 있습니다.'
          : data.status === 'compile_error'
            ? '컴파일 단계에서 종료되었습니다.'
            : '저장된 진행률이 없습니다.'}
      </p>
    );
  }
  const stop = Math.max(start, end ?? start, points.at(-1)!.at);
  const duration = stop - start;
  const plot = points.map((p) => ({
    ...p,
    x: duration
      ? Math.min(100, Math.max(0, (100 * (p.at - start)) / duration))
      : 100,
    y: 100 - (100 * Math.min(p.current, total)) / total,
  }));
  const line =
    'M0 100 ' + plot.map((p) => 'H' + p.x + 'V' + p.y).join(' ') + ' H100';
  const index = Math.min(cursor ?? plot.length - 1, plot.length - 1);
  const active = plot[index];
  const count = active.current + ' / ' + total + '개';
  const percent = Math.floor((100 * active.current) / total) + '%';
  function select(event: PointerEvent<HTMLDivElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    const x = (100 * (event.clientX - box.left)) / box.width;
    setCursor(
      plot.reduce(
        (best, p, i) =>
          Math.abs(p.x - x) <= Math.abs(plot[best].x - x) ? i : best,
        0,
      ),
    );
  }
  return (
    <>
      <div className="mt-3 flex items-center justify-between text-xs text-slate-500 tabular-nums">
        <span>
          {cursor == null ? '테스트' : '+' + elapsed(active.at - start)}
        </span>
        <span>
          {count}
          <strong className="ml-2 text-sm text-indigo-700">{percent}</strong>
        </span>
      </div>
      <div className="relative mt-5 mr-2 mb-6 ml-11 h-28 text-[11px] text-slate-500 tabular-nums">
        {[0, 50, 100].map((y) => (
          <div
            key={y}
            style={{ top: y + '%' }}
            className="absolute inset-x-0 border-t border-slate-200"
          >
            <span className="absolute right-full mr-2 -translate-y-1/2">
              {100 - y}%
            </span>
          </div>
        ))}
        <div
          className="absolute inset-0 cursor-crosshair rounded-sm outline-offset-4 focus-visible:outline-2 focus-visible:outline-indigo-500"
          role="slider"
          aria-label="채점 진행률 시점"
          aria-valuemin={0}
          aria-valuemax={plot.length - 1}
          aria-valuenow={index}
          aria-valuetext={
            elapsed(active.at - start) + ' · ' + count + ' · ' + percent
          }
          tabIndex={0}
          onPointerMove={select}
          onPointerDown={select}
          onPointerLeave={(e) => {
            if (e.pointerType === 'mouse') setCursor(null);
          }}
          onBlur={() => setCursor(null)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowLeft' || e.key === 'ArrowDown')
              setCursor(Math.max(0, index - 1));
            else if (e.key === 'ArrowRight' || e.key === 'ArrowUp')
              setCursor(Math.min(plot.length - 1, index + 1));
            else if (e.key === 'Home') setCursor(0);
            else if (e.key === 'End' || e.key === 'Escape') setCursor(null);
            else return;
            e.preventDefault();
          }}
        >
          <svg
            className="pointer-events-none size-full"
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id={gradient} x2="0" y2="1">
                <stop stopColor="#6366f1" stopOpacity=".18" />
                <stop offset="1" stopColor="#6366f1" stopOpacity=".03" />
              </linearGradient>
            </defs>
            <path d={line + ' V100 Z'} fill={'url(#' + gradient + ')'} />
            <path
              d={line}
              fill="none"
              stroke="var(--zoj-accent)"
              strokeWidth="2"
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
          {cursor != null && (
            <span
              className="absolute inset-y-0 border-l border-dashed border-indigo-400"
              style={{ left: active.x + '%' }}
            />
          )}
          {plot.map((p, i) => (
            <span
              key={i}
              style={{ top: p.y + '%', left: p.x + '%' }}
              className={
                'pointer-events-none absolute -translate-1/2 rounded-full bg-indigo-600 ' +
                (index === i
                  ? 'z-10 size-2.5 border-2 border-white ring-2 ring-indigo-600'
                  : 'size-1.5')
              }
            />
          ))}
        </div>
        <span className="absolute top-full left-0 mt-2">시작</span>
        <span className="absolute top-full right-0 mt-2">
          {elapsed(duration)}
        </span>
      </div>
    </>
  );
}

function Stages({ data }: { data: SubmissionTimeline }) {
  const stages = [
    {
      label: data.rejudged ? '재채점 접수' : '제출 접수',
      at: data.requested_at,
    },
    { label: '채점 준비', at: data.preparing_at },
    { label: '테스트 시작', at: data.judging_at },
    {
      label: data.status === 'compile_error' ? '컴파일 에러' : '채점 종료',
      at: data.finished_at,
    },
  ].filter((stage) => stage.at != null);
  return (
    <section
      aria-label="진행 기록"
      className="border-t border-slate-200 pt-4 md:border-t-0 md:border-l md:pt-0 md:pl-6"
    >
      <header className="flex items-center justify-between gap-3">
        <h3 className="text-sm font-semibold">진행 기록</h3>
        <span className="text-xs text-slate-500">한국 시간</span>
      </header>
      <ol className="mt-5">
        {stages.map(({ label, at }, i) => {
          const date = new Date(at! * 1000);
          const last = i === stages.length - 1;
          return (
            <li
              key={label}
              className="relative flex flex-wrap items-center justify-between gap-x-3 gap-y-1 pb-5 pl-5 text-sm last:pb-0"
            >
              {!last && (
                <span className="absolute top-2.5 bottom-0 left-1 translate-y-2.5 border-l border-slate-200" />
              )}
              <span
                className={
                  'absolute top-1.5 left-0 size-2 rounded-full ' +
                  (last
                    ? 'bg-indigo-600 ring-4 ring-indigo-100'
                    : 'bg-slate-300')
                }
              />
              <span
                className={
                  last ? 'font-semibold text-indigo-700' : 'text-slate-700'
                }
              >
                {label}
              </span>
              <time
                dateTime={date.toISOString()}
                title={day.format(date) + ' ' + clock.format(date)}
                className="text-xs text-slate-500 tabular-nums"
              >
                {clock.format(date)}
              </time>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

export default function SubmissionProgressHistory({
  contestId,
  submission,
  token,
}: {
  contestId: string;
  submission: Submission;
  token: string;
}) {
  const visible = useDocumentVisibility();
  const pending = isSubmissionPending(submission.status);
  const { submission_id: id } = submission;
  const history = useQuery({
    queryKey: [
      'operator',
      'submission-progress-history',
      contestId,
      id,
      tokenQueryIdentity(token),
      pending ? 'active' : submission.status,
      submission.rejudged,
      submission.rejudging_progress?.rejudging_id,
    ],
    queryFn: ({ signal }) =>
      getOperatorSubmissionTimeline(contestId, id, token, signal),
    enabled: Boolean(contestId && id && token),
    gcTime: 0,
    retry: false,
    refetchOnWindowFocus: false,
    refetchInterval: (query) =>
      visible && pending && !query.state.error ? 1000 : false,
    refetchIntervalInBackground: false,
  });
  if (
    isApiClientError(history.error) &&
    [401, 403, 404].includes(history.error.status)
  )
    return null;
  if (!history.data)
    return (
      <p className="text-sm text-slate-500" role="status">
        {history.isError
          ? '진행 기록을 불러오지 못했습니다.'
          : '진행 기록을 불러오는 중입니다.'}
      </p>
    );
  const data = history.data;
  return (
    <section
      className="zoj-inset grid gap-5 sm:p-5 md:grid-cols-[minmax(0,1.45fr)_minmax(15rem,1fr)] md:gap-6"
      aria-label="채점 진행 내역"
    >
      <div className="flex min-w-0 flex-col">
        <h3 className="text-sm font-semibold">채점 진행률</h3>
        <ProgressChart key={data.judging_at} data={data} />
      </div>
      <Stages data={data} />
    </section>
  );
}
