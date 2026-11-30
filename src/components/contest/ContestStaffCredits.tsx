import { useId } from 'react';
import type {
  ContestStaffCreditMember,
  ContestStaffCredits as Credits,
} from '@/domains/contestAdministration/types';
import './ContestStaffCredits.css';

type Credit = { name: string; username: string; role?: string };

function creditMember(member: ContestStaffCreditMember | string): Credit {
  const name = (typeof member === 'string' ? member : member.name).trim();
  const username =
    typeof member === 'string' ? '' : (member.username?.trim() ?? '');
  return {
    name: /[^\s@]+@[^\s@]+\.[^\s@]+/.test(name) ? '' : name,
    username: username.includes('@') ? '' : username,
  };
}

export default function ContestStaffCredits({
  credits,
}: {
  credits?: Credits | null;
}) {
  const title = useId();
  if (!credits) return null;

  const leadership = [...credits.leadership]
    .sort((a, b) => Number(b.role === 'owner') - Number(a.role === 'owner'))
    .map((member) => ({
      ...creditMember(member),
      role: member.role === 'owner' ? '총괄' : '마스터',
    }));
  const groups: {
    label: string;
    members: Credit[];
  }[] = [
    {
      label: '운영진',
      members: [...leadership, ...credits.operators.map(creditMember)],
    },
    {
      label: '출제진',
      members: credits.authors.map(creditMember),
    },
    {
      label: '검수진',
      members: credits.reviewers.map(creditMember),
    },
  ];
  const visibleGroups = groups
    .map(({ label, members }) => ({
      label,
      members: members.filter(({ name, username }) => name || username),
    }))
    .filter(({ members }) => members.length);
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
              {members.map(({ name, username, role }, index) => (
                <li key={`${index}:${username || name}`}>
                  {name && <strong>{name}</strong>}
                  {username && (
                    <bdi className="contest-staff-credit-username" dir="ltr">
                      @{username}
                    </bdi>
                  )}
                  {role && <span>{role}</span>}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}
