import { useId } from 'react';
import type { ContestStaffCredits as Credits } from '@/domains/contestAdministration/types';
import './ContestStaffCredits.css';

export default function ContestStaffCredits({
  credits,
}: {
  credits?: Credits | null;
}) {
  const title = useId();
  if (!credits) return null;

  const groups: {
    label: string;
    members: { name: string; role?: string }[];
  }[] = [
    {
      label: '총괄/마스터',
      members: credits.leadership.map(({ name, role }) => ({
        name,
        role: role === 'owner' ? '총괄' : '마스터',
      })),
    },
    {
      label: '운영진',
      members: credits.operators.map((name) => ({ name })),
    },
    {
      label: '출제진',
      members: credits.authors.map((name) => ({ name })),
    },
    {
      label: '검수진',
      members: credits.reviewers.map((name) => ({ name })),
    },
  ];
  const visibleGroups = groups.filter(({ members }) => members.length);
  if (!visibleGroups.length) return null;

  return (
    <section aria-labelledby={title} className="contest-staff-credits">
      <h3 id={title} className="contest-staff-credits-title">
        대회 크레딧
      </h3>
      <div className="contest-staff-credits-groups">
        {visibleGroups.map(({ label, members }) => (
          <div key={label} className="contest-staff-credits-group">
            <h4>{label}</h4>
            <ul>
              {members.map(({ name, role }, index) => (
                <li key={`${index}:${name}`}>
                  <strong>{name}</strong>
                  {role ? <span>{role}</span> : null}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}
