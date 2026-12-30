import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';

function CertificationMark({ withLabel = false }: { withLabel?: boolean }) {
  const [tip, setTip] = useState<{ left: number; top: number } | null>(null);

  function show(link: HTMLAnchorElement) {
    const box = link.getBoundingClientRect();
    setTip({
      left: Math.max(
        88,
        Math.min(window.innerWidth - 88, box.left + box.width / 2),
      ),
      top: box.top > 52 ? box.top - 8 : box.bottom + 42,
    });
  }

  useEffect(() => {
    if (!tip) return;
    const hide = () => setTip(null);
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') hide();
    };
    window.addEventListener('scroll', hide, true);
    window.addEventListener('resize', hide);
    window.addEventListener('keydown', escape);
    return () => {
      window.removeEventListener('scroll', hide, true);
      window.removeEventListener('resize', hide);
      window.removeEventListener('keydown', escape);
    };
  }, [tip]);

  return (
    <Link
      to="/support/certification"
      aria-label="ZOJ 인증 대회"
      className="contest-certification-mark relative z-10 inline-flex shrink-0 items-center gap-1 rounded-md text-indigo-600 focus-visible:outline-2 focus-visible:-outline-offset-1 dark:text-indigo-400"
      onPointerEnter={(event) => {
        if (event.pointerType !== 'touch') show(event.currentTarget);
      }}
      onPointerLeave={() => setTip(null)}
      onFocus={(event) => show(event.currentTarget)}
      onBlur={() => setTip(null)}
    >
      <svg
        className="size-[min(1.08em,36px)] transition-transform hover:scale-110 motion-reduce:transition-none"
        viewBox="0 0 24 24"
        fill="currentColor"
        aria-hidden="true"
      >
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
      {withLabel && <span>ZOJ 인증 대회</span>}
      {tip &&
        createPortal(
          <span
            role="tooltip"
            className="pointer-events-none fixed z-[9999] max-w-40 -translate-x-1/2 -translate-y-full rounded-lg bg-slate-900 px-3 py-2 text-center text-xs leading-4 font-semibold text-white shadow-md"
            style={tip}
          >
            ZOJ 인증 대회
          </span>,
          document.body,
        )}
    </Link>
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
  return <CertificationMark withLabel />;
}
