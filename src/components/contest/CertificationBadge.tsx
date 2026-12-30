function CertificationMark() {
  return (
    <span
      role="img"
      aria-label="ZOJ 인증 대회"
      title="ZOJ 운영진이 인증한 대회입니다."
      className="contest-certification-mark inline-flex size-[min(1.08em,36px)] shrink-0 align-middle text-indigo-600 dark:text-indigo-400"
    >
      <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M9.68 2.1a3.7 3.7 0 0 1 4.64 0l1.17.94 1.5.16a3.7 3.7 0 0 1 3.28 3.28l.16 1.5.94 1.17a4.5 4.5 0 0 1 0 5.7l-.94 1.17-.16 1.5a3.7 3.7 0 0 1-3.28 3.28l-1.5.16-1.17.94a3.7 3.7 0 0 1-4.64 0l-1.17-.94-1.5-.16a3.7 3.7 0 0 1-3.28-3.28l-.16-1.5-.94-1.17a4.5 4.5 0 0 1 0-5.7l.94-1.17.16-1.5A3.7 3.7 0 0 1 7.01 3.2l1.5-.16z" />
        <path
          d="m7.5 12.1 3 3 6-6.2"
          fill="none"
          stroke="white"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="2.35"
        />
      </svg>
    </span>
  );
}

export function ContestName({
  title,
  certified,
}: {
  title: string;
  certified?: boolean;
}) {
  if (!certified) return title;
  return (
    <span className="inline-flex max-w-full items-center gap-[0.3em] align-top">
      <span className="contest-certified-title min-w-0 wrap-anywhere">
        {title}
      </span>
      <CertificationMark />
    </span>
  );
}

export default function CertificationBadge() {
  return (
    <span className="inline-flex shrink-0 items-center gap-1 text-sm font-bold text-indigo-600 dark:text-indigo-400">
      <CertificationMark />
      <span aria-hidden="true">ZOJ 인증 대회</span>
    </span>
  );
}
