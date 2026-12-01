import { presentationLoginRoute } from '@/domains/presentationAccess/paths';
import { presentationPath } from '@/domains/presentationAccess/session';
import { SITE_ORIGIN } from '@/shared/seo/metadata';

export type PresentationLoginTarget = {
  contestId: string;
  divisionIds: string[];
};

export type PresentationLoginLink = PresentationLoginTarget & { email: string };

const identifier = /^[a-zA-Z0-9_-]{1,128}$/;
const account = /^[a-z0-9._+-]{1,64}@score\.zoj\.kr$/;

export function normalizePresentationAccount(value: string) {
  const email = value.trim().toLowerCase();
  return account.test(email) ? email : null;
}

export function parsePresentationLoginTarget(search: string) {
  if (search.length > 4096) return null;
  const query = new URLSearchParams(search);
  const contestIds = query.getAll('contestId');
  const divisionIds = [...new Set(query.getAll('divisionId'))];
  if (
    contestIds.length !== 1 ||
    !identifier.test(contestIds[0]) ||
    divisionIds.length > 64 ||
    divisionIds.some((id) => !identifier.test(id))
  )
    return null;
  return { contestId: contestIds[0], divisionIds };
}

export function parsePresentationLoginLink(
  search: string,
  hash: string,
): PresentationLoginLink | null {
  if (hash.length > 4096) return null;
  const target = parsePresentationLoginTarget(search);
  const fragment = new URLSearchParams(hash.replace(/^#/, ''));
  const email = normalizePresentationAccount(fragment.get('account') ?? '');
  return target && email && fragment.size === 1 ? { ...target, email } : null;
}

export function presentationLoginPath(target?: PresentationLoginTarget | null) {
  if (!target) return presentationLoginRoute;
  const query = new URLSearchParams({ contestId: target.contestId });
  target.divisionIds.forEach((id) => query.append('divisionId', id));
  return `${presentationLoginRoute}?${query}`;
}

export function presentationLoginUrl(
  contestId: string,
  email: string,
  divisionIds: string[] = [],
) {
  const query = new URLSearchParams({ contestId });
  [...new Set(divisionIds)].forEach((id) => query.append('divisionId', id));
  // A fragment stays out of HTTP requests, referrers and server access logs.
  const fragment = new URLSearchParams({ account: email.trim().toLowerCase() });
  if (!parsePresentationLoginLink(query.toString(), fragment.toString()))
    throw new TypeError('Invalid presentation login link');
  return `${SITE_ORIGIN}${presentationLoginRoute}?${query}#${fragment}`;
}

export function targetPresentationPath(link: PresentationLoginTarget) {
  const query = new URLSearchParams();
  link.divisionIds.forEach((id) => query.append('divisionId', id));
  return `${presentationPath(link.contestId)}${query.size ? `?${query}` : ''}`;
}
