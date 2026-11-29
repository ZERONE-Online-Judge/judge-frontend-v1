import type { ReactNode } from 'react';

export default function ContestPublicPageHeading({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children?: ReactNode;
}) {
  return (
    <header className="contest-public-page-heading">
      <div>
        <p className="experience-eyebrow">CONTESTS</p>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {children}
    </header>
  );
}
