import { centralSsoEnabled } from '@/shared/lib/loginRedirect';
import {
  acquireFrontendUpdateBlocker,
  protectFrontendWrite,
} from '@/shared/lib/frontendUpdateSafety';
import {
  ApiClientError,
  isParticipantAccessBlockedError,
  toApiError,
} from '@/shared/api/errors';
import { reportParticipantAccessBlocked } from '@/shared/api/participantAccess';
import {
  changeNoticeRequestInit,
  recordSavedChangeNotice,
  requestChangeNotice,
  type ChangeNoticeDraft,
  type SavedChangeNotice,
} from '@/shared/api/changeNotice';
import { tokenQueryIdentity } from '@/domains/identityAccess/queryIdentity';
import type {
  ApiPageMeta,
  ApiPagePayload,
  ApiRawResponse,
} from '@/shared/api/types';
import {
  emitSessionSync,
  expireStoredAccountSession,
  loadStoredGeneralSession,
  loadStoredParticipantSession,
  mapGeneralSession,
  mapStaffSession,
  saveGeneralSession,
  saveParticipantSession,
  SESSION_EXPIRED_EVENT,
  type SessionExpiredEventDetail,
} from '@/domains/identityAccess/sessionStorage';
import type { GeneralSession } from '@/domains/identityAccess/types';
import type { ParticipantSession } from '@/domains/teamParticipation/types';

export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? '/api';

let staffRefreshInFlight: Promise<string | null> | null = null;
let generalRefreshInFlight: Promise<string | null> | null = null;
let participantRefreshInFlight: Promise<string | null> | null = null;
const participantSessionChecks = new Map<string, Promise<ApiRawResponse>>();
let activePasskeyCeremonies = 0;

export function isPasskeyCeremonyActive() {
  return activePasskeyCeremonies > 0;
}

export async function withPasskeyCeremony<T>(action: () => Promise<T>) {
  activePasskeyCeremonies++;
  const release = acquireFrontendUpdateBlocker('operation');
  try {
    return await action();
  } finally {
    activePasskeyCeremonies--;
    release();
  }
}
let generalSessionRequestInFlight: {
  identity: string;
  promise: Promise<ApiRawResponse>;
} | null = null;

type DataEnvelope<T> = {
  data?: T;
  page?: ApiPageMeta;
};

export function parseContestId(path: string) {
  const match = path.match(/\/contests\/([^/]+)/);
  return match?.[1] ?? null;
}

export async function apiFetchRaw(
  path: string,
  token?: string,
  init?: RequestInit,
): Promise<ApiRawResponse> {
  const release = protectFrontendWrite(init);
  try {
    return await performApiFetchRaw(path, token, init);
  } finally {
    release();
  }
}

async function performApiFetchRaw(
  path: string,
  token?: string,
  init?: RequestInit,
): Promise<ApiRawResponse> {
  // SSO restoration and ordinary refresh both rotate the same server token.
  // Sharing only /refresh calls lets arrival/focus restoration invalidate a
  // token while another request is still retrying with it.
  if (
    init?.method === 'POST' &&
    (path === '/auth/general/sso' || path === '/auth/general/refresh')
  ) {
    const general = loadStoredGeneralSession();
    const identity = JSON.stringify([
      general?.accessToken,
      general?.refreshToken,
      // A cookie-only recheck must not join a request reusing the rejected bearer.
      !general?.refreshToken && Boolean(token),
      init.body ?? '{}',
    ]);
    if (generalSessionRequestInFlight?.identity === identity) {
      return generalSessionRequestInFlight.promise;
    }
    const request = {
      identity,
      promise: sendApiFetchRaw(path, token, init).finally(() => {
        if (generalSessionRequestInFlight === request)
          generalSessionRequestInFlight = null;
      }),
    };
    generalSessionRequestInFlight = request;
    return request.promise;
  }
  return sendApiFetchRaw(path, token, init);
}

async function sendApiFetchRaw(
  path: string,
  token?: string,
  init?: RequestInit,
): Promise<ApiRawResponse> {
  const isFormData = init?.body instanceof FormData;
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    credentials: 'include',
    headers: {
      ...(isFormData ? {} : { 'content-type': 'application/json' }),
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      ...init?.headers,
    },
  });
  const payload = await response.json().catch(() => null);
  rejectSuspendedAccount(response, payload, token);

  return { response, payload };
}

function rejectSuspendedAccount(
  response: Response,
  payload: unknown,
  token?: string,
) {
  if (response.ok) return;
  const error = toApiError(response, payload);
  if (error.code !== 'account_suspended') return;
  const general = loadStoredGeneralSession();
  const participant = loadStoredParticipantSession();
  if (
    !token ||
    token === general?.accessToken ||
    token === participant?.accessToken
  ) {
    saveGeneralSession(null);
    saveParticipantSession(null);
    emitSessionSync();
    window.dispatchEvent(
      new CustomEvent('zoj:account-suspended', {
        detail: { reason: error.details?.reason },
      }),
    );
  }
  throw error;
}

export function canAttemptAutoRefresh(path: string) {
  if (!path.startsWith('/')) return false;
  if (path === '/auth/staff/refresh' || path === '/auth/general/refresh')
    return false;
  if (path === '/auth/general/sso') return false;
  if (path.startsWith('/auth/general/passkeys/login/')) return false;
  if (path === '/auth/staff/login' || path === '/auth/general/otp/verify')
    return false;
  if (
    path === '/auth/staff/otp/verify' ||
    path === '/auth/general/password/otp/verify'
  )
    return false;
  if (
    path === '/auth/general/password/login' ||
    path === '/auth/general/login-method'
  )
    return false;
  if (path === '/auth/general/password/otp/request') return false;
  if (
    path === '/auth/general/otp/request' ||
    path === '/auth/staff/otp/request'
  )
    return false;
  if (path === '/auth/staff/logout' || path === '/auth/general/logout')
    return false;

  return true;
}

function storedReplacementTokenForRequest(
  token: string,
  path: string,
): string | null {
  const contestId = parseContestId(path);
  const participant = loadStoredParticipantSession();
  const general = loadStoredGeneralSession();
  // These endpoints issue contest credentials from the account's login. A
  // saved (possibly expired) contest credential must never replace its parent.
  if (path.startsWith('/auth/general/')) {
    return general?.accessToken && general.accessToken !== token
      ? general.accessToken
      : null;
  }
  if (
    participant?.isPreview &&
    participant.contestId === contestId &&
    general?.account.email === participant.member.email
  ) {
    return general.accessToken !== token ? general.accessToken : null;
  }
  if (
    !participant?.isPreview &&
    contestId &&
    participant?.accessToken &&
    participant.accessToken !== token &&
    (!participant.contestId || participant.contestId === contestId)
  ) {
    return participant.accessToken;
  }

  if (
    (path.startsWith('/operator/') || path.startsWith('/admin/')) &&
    general?.operatorSession?.accessToken &&
    general.operatorSession.accessToken !== token
  ) {
    return general.operatorSession.accessToken;
  }

  if (
    general?.accessToken &&
    general.accessToken !== token &&
    participant?.accessToken !== token &&
    (path.startsWith('/auth/general/') || contestId)
  ) {
    return general.accessToken;
  }

  return null;
}

async function expiredParticipantSessionResponse(
  path: string,
  token: string | undefined,
  status: number,
): Promise<ApiRawResponse | null> {
  if (status !== 404 || !token) return null;
  const contestId = path.match(
    /^\/(?:public\/)?contests\/([^/?]+)(?:\/|\?|$)/,
  )?.[1];
  const participant = loadStoredParticipantSession();
  if (
    !contestId ||
    !participant ||
    participant.isPreview ||
    participant.accessToken !== token ||
    (participant.contestId && participant.contestId !== contestId)
  )
    return null;

  // Optional contest authentication deliberately conceals private resources
  // behind 404. Ask the authenticated session endpoint whether this is expiry
  // before attempting renewal; a genuine missing resource must remain a 404.
  const key = `${contestId}:${token}`;
  let check = participantSessionChecks.get(key);
  if (!check) {
    check = apiFetchRaw(
      `/contests/${contestId}/participant-session/me`,
      token,
    ).finally(() => participantSessionChecks.delete(key));
    participantSessionChecks.set(key, check);
  }
  try {
    const result = await check;
    return result.response.status === 401 ? result : null;
  } catch {
    // An unavailable check does not prove that the login has expired.
    return null;
  }
}

function preferredStoredTokenForRequest(
  path: string,
  token?: string,
): string | undefined {
  if (token) return storedReplacementTokenForRequest(token, path) ?? token;

  const general = loadStoredGeneralSession();
  if (
    (path.startsWith('/operator/') || path.startsWith('/admin/')) &&
    general?.operatorSession?.accessToken
  ) {
    return general.operatorSession.accessToken;
  }

  if (
    (path === '/auth/general/me' || path.startsWith('/auth/general/')) &&
    general?.accessToken
  ) {
    return general.accessToken;
  }

  const contestId = parseContestId(path);
  const participant = loadStoredParticipantSession();
  if (
    participant?.isPreview &&
    participant.contestId === contestId &&
    general?.account.email === participant.member.email
  ) {
    return general.accessToken;
  }
  if (
    !participant?.isPreview &&
    contestId &&
    participant?.accessToken &&
    (!participant.contestId || participant.contestId === contestId)
  ) {
    return participant.accessToken;
  }

  return token;
}

async function refreshOperatorAccessTokenViaGeneralSession(): Promise<
  string | null
> {
  const general = loadStoredGeneralSession();
  if (!general?.accessToken) return null;

  let generalToken = general.accessToken;
  if (general.refreshToken) {
    generalToken =
      (await refreshGeneralAccessToken(generalToken)) ?? generalToken;
  }

  let result = await apiFetchRaw('/auth/general/me', generalToken);

  if (result.response.status === 401) {
    const refreshedGeneral = await refreshGeneralAccessToken(generalToken);
    if (!refreshedGeneral) return null;

    generalToken = refreshedGeneral;
    result = await apiFetchRaw('/auth/general/me', generalToken);
  }

  if (!result.response.ok) return null;

  const currentGeneral = loadStoredGeneralSession();
  if (currentGeneral?.accessToken !== generalToken) return null;

  const next = mapGeneralSession(
    (result.payload as DataEnvelope<Parameters<typeof mapGeneralSession>[0]>)
      .data!,
    currentGeneral,
  );
  saveGeneralSession(next);
  emitSessionSync();

  return next.operatorSession?.accessToken ?? null;
}

async function refreshStaffAccessToken(token: string): Promise<string | null> {
  const general = loadStoredGeneralSession();
  if (general?.operatorSession?.accessToken !== token) return null;

  const operatorSession = general.operatorSession;
  if (!operatorSession.refreshToken) {
    return refreshOperatorAccessTokenViaGeneralSession();
  }

  if (!staffRefreshInFlight) {
    staffRefreshInFlight = (async () => {
      const { response, payload } = await apiFetchRaw(
        '/auth/staff/refresh',
        undefined,
        {
          method: 'POST',
          ...(operatorSession.refreshToken
            ? {
                body: JSON.stringify({
                  refresh_token: operatorSession.refreshToken,
                }),
              }
            : {}),
        },
      );
      if (!response.ok) {
        if (response.status === 401 || response.status === 403) {
          clearStoredSessionForFailedToken(token, '/auth/staff/refresh');
          return null;
        }
        throw toApiError(response, payload);
      }

      const data = (
        payload as DataEnvelope<Partial<Parameters<typeof mapStaffSession>[0]>>
      ).data;
      if (!data) return null;

      const refreshed = mapStaffSession({
        access_token: data.access_token ?? operatorSession.accessToken,
        refresh_token: data.refresh_token ?? operatorSession.refreshToken,
        staff: data.staff ?? operatorSession.staff,
        default_redirect:
          data.default_redirect ?? operatorSession.defaultRedirect,
      });
      const nextGeneral: GeneralSession = {
        ...general,
        operatorSession: refreshed,
      };
      if (loadStoredGeneralSession()?.accessToken !== general.accessToken)
        return null;
      saveGeneralSession(nextGeneral);
      emitSessionSync();
      return refreshed.accessToken;
    })().finally(() => {
      staffRefreshInFlight = null;
    });
  }

  return staffRefreshInFlight;
}

async function refreshGeneralAccessToken(
  token: string,
  cookieOnly = false,
): Promise<string | null> {
  const general = loadStoredGeneralSession();
  if (!general || general.accessToken !== token) return null;

  if (!generalRefreshInFlight) {
    generalRefreshInFlight = (async () => {
      const { response, payload } = await apiFetchRaw(
        '/auth/general/refresh',
        general.refreshToken || cookieOnly ? undefined : token,
        {
          method: 'POST',
          ...(general.refreshToken
            ? { body: JSON.stringify({ refresh_token: general.refreshToken }) }
            : {}),
        },
      );
      if (!response.ok) {
        if (response.status === 401 || response.status === 403) {
          clearStoredSessionForFailedToken(token, '/auth/general/refresh');
          return null;
        }
        // A temporary refresh failure does not make the original access-token
        // 401 authoritative evidence that the whole login has been revoked.
        throw toApiError(response, payload);
      }

      const next = mapGeneralSession(
        (payload as DataEnvelope<Parameters<typeof mapGeneralSession>[0]>)
          .data!,
        general,
      );
      // A cookie may have changed accounts in another tab. Only the shared
      // login flow may switch accounts and clear the old query cache.
      if (
        centralSsoEnabled() &&
        !general.refreshToken &&
        next.account.email !== general.account.email
      )
        return null;
      // A revocation event or a newer login may have arrived while refreshing.
      // Never restore credentials that the logout flow has already removed.
      const current = loadStoredGeneralSession();
      if (current?.accessToken !== token) {
        return current?.accessToken === next.accessToken
          ? current.accessToken
          : null;
      }
      saveGeneralSession(next);
      const participant = loadStoredParticipantSession();
      if (
        participant?.isPreview &&
        participant.member.email === next.account.email
      ) {
        saveParticipantSession({
          ...participant,
          accessToken: next.accessToken,
        });
      }
      emitSessionSync();
      return next.accessToken;
    })().finally(() => {
      generalRefreshInFlight = null;
    });
  }

  return generalRefreshInFlight;
}

async function refreshParticipantAccessToken(
  token: string,
  path: string,
): Promise<string | null> {
  const participant = loadStoredParticipantSession();
  if (
    !participant ||
    participant.isPreview ||
    participant.accessToken !== token
  )
    return null;

  if (!participantRefreshInFlight) {
    participantRefreshInFlight = (async () => {
      const general = loadStoredGeneralSession();
      if (!general) return null;

      const contestId = participant.contestId || parseContestId(path);
      if (!contestId) return null;

      let generalToken = general.accessToken;
      let sessionResponse = await apiFetchRaw(
        `/auth/general/contests/${contestId}/participant-session`,
        generalToken,
        { method: 'POST' },
      );

      if (sessionResponse.response.status === 401) {
        const refreshedGeneral = await refreshGeneralAccessToken(generalToken);
        if (!refreshedGeneral) {
          clearStoredSessionForFailedToken(
            token,
            `/auth/general/contests/${contestId}/participant-session`,
          );
          return null;
        }

        generalToken = refreshedGeneral;
        sessionResponse = await apiFetchRaw(
          `/auth/general/contests/${contestId}/participant-session`,
          generalToken,
          { method: 'POST' },
        );
      }

      if (!sessionResponse.response.ok) {
        const error = toApiError(
          sessionResponse.response,
          sessionResponse.payload,
        );
        if (isParticipantAccessBlockedError(error)) {
          reportParticipantAccessBlocked(path, error);
          throw error;
        }
        if (
          sessionResponse.response.status === 401 ||
          sessionResponse.response.status === 403
        ) {
          clearStoredSessionForFailedToken(
            token,
            `/auth/general/contests/${contestId}/participant-session`,
          );
          return null;
        }
        throw error;
      }

      const data = (
        sessionResponse.payload as DataEnvelope<{
          access_token: string;
          team: ParticipantSession['team'];
          member: ParticipantSession['member'];
          division: ParticipantSession['division'];
        }>
      ).data;

      if (!data) return null;

      const next: ParticipantSession = {
        accessToken: data.access_token,
        contestId,
        team: data.team,
        member: data.member,
        division: data.division,
      };
      if (loadStoredParticipantSession()?.accessToken !== token) return null;
      saveParticipantSession(next);
      emitSessionSync();
      return next.accessToken;
    })().finally(() => {
      participantRefreshInFlight = null;
    });
  }

  return participantRefreshInFlight;
}

async function tryRefreshTokenForRequest(
  token: string,
  path: string,
): Promise<string | null> {
  const replacement = storedReplacementTokenForRequest(token, path);
  if (replacement) return replacement;

  const general = loadStoredGeneralSession();
  const participant = loadStoredParticipantSession();
  if (
    centralSsoEnabled() &&
    general?.accessToken === token &&
    !general.refreshToken
  ) {
    const renewed = await refreshGeneralAccessToken(token);
    // The projection can be reused at the expiry boundary even though /me
    // already rejected it. Ask SSO once without that local bearer. Never
    // replay an operation as a different account or loop on a denial.
    if (renewed === token && path === '/auth/general/me') {
      return refreshGeneralAccessToken(token, true);
    }
    return renewed;
  }
  if (
    general?.accessToken === token &&
    (path.startsWith('/auth/general/') ||
      (participant?.isPreview &&
        participant.member.email === general.account.email))
  ) {
    return refreshGeneralAccessToken(token);
  }

  if (path.startsWith('/operator/') || path.startsWith('/admin/')) {
    const refreshedOperator =
      await refreshOperatorAccessTokenViaGeneralSession();
    if (refreshedOperator && refreshedOperator !== token)
      return refreshedOperator;
  }

  const refreshedStaff = await refreshStaffAccessToken(token);
  if (refreshedStaff) return refreshedStaff;

  const refreshedGeneral = await refreshGeneralAccessToken(token);
  if (refreshedGeneral) return refreshedGeneral;

  const refreshedParticipant = await refreshParticipantAccessToken(token, path);
  if (refreshedParticipant) return refreshedParticipant;

  return null;
}

export async function refreshActiveAccessTokens() {
  if (isPasskeyCeremonyActive()) return false;
  const general = loadStoredGeneralSession();
  if (!general?.accessToken) return false;

  const refreshedGeneral = await refreshGeneralAccessToken(general.accessToken);
  return Boolean(refreshedGeneral);
}

function clearStoredSessionForFailedToken(token: string, path: string) {
  const general = loadStoredGeneralSession();
  // Contest uses the same bearer for account and operator requests. A local
  // endpoint can still deny access after SSO confirms an active account.
  // The refresh endpoint and explicit revocation stream remain authoritative.
  if (
    centralSsoEnabled() &&
    general?.accessToken === token &&
    !general.refreshToken &&
    path !== '/auth/general/refresh'
  )
    return;
  if (expireStoredAccountSession(token, path)) return;
  let changed = false;

  if (general?.accessToken === token) {
    saveGeneralSession(null);
    changed = true;
  } else if (general?.operatorSession?.accessToken === token) {
    saveGeneralSession({ ...general, operatorSession: null });
    changed = true;
  }

  const participant = loadStoredParticipantSession();
  const contestId = parseContestId(path);
  if (
    (participant?.accessToken === token ||
      (participant?.isPreview &&
        general?.accessToken === token &&
        participant.member.email === general.account.email)) &&
    (!contestId ||
      !participant.contestId ||
      participant.contestId === contestId)
  ) {
    saveParticipantSession(null);
    changed = true;
  }

  if (changed) {
    emitSessionSync();
    if (typeof window !== 'undefined') {
      const currentPath = `${window.location.pathname}${window.location.search}${window.location.hash}`;
      window.dispatchEvent(
        new CustomEvent<SessionExpiredEventDetail>(SESSION_EXPIRED_EVENT, {
          detail: { currentPath, requestPath: path },
        }),
      );
    }
  }
}

export async function apiRequest<T>(
  path: string,
  token?: string,
  init?: RequestInit,
  noticeAttempts = 0,
): Promise<T> {
  const release = protectFrontendWrite(init);
  try {
    return await performApiRequest<T>(path, token, init, noticeAttempts);
  } finally {
    release();
  }
}

async function performApiRequest<T>(
  path: string,
  token?: string,
  init?: RequestInit,
  noticeAttempts = 0,
): Promise<T> {
  let currentToken = preferredStoredTokenForRequest(path, token);
  let result = await apiFetchRaw(path, currentToken, init);
  result =
    (await expiredParticipantSessionResponse(
      path,
      currentToken,
      result.response.status,
    )) ?? result;

  if (
    !result.response.ok &&
    result.response.status === 401 &&
    currentToken &&
    canAttemptAutoRefresh(path)
  ) {
    const refreshedToken = await tryRefreshTokenForRequest(currentToken, path);
    if (refreshedToken) {
      currentToken = refreshedToken;
      result = await apiFetchRaw(path, currentToken, init);
    }
  }

  if (
    !result.response.ok &&
    path.startsWith('/operator/') &&
    noticeAttempts < 3
  ) {
    const error = toApiError(result.response, result.payload);
    if (error.code === 'change_notice_required') {
      const draft = error.details as ChangeNoticeDraft;
      if (
        typeof draft?.title === 'string' &&
        typeof draft.body === 'string' &&
        typeof draft.fingerprint === 'string'
      ) {
        const approval = await requestChangeNotice(draft);
        if (!approval)
          throw new ApiClientError(
            409,
            'change_notice_cancelled',
            '변경을 취소했습니다. 입력한 내용은 유지됩니다.',
          );
        return apiRequest<T>(
          path,
          currentToken,
          changeNoticeRequestInit(init, approval),
          noticeAttempts + 1,
        );
      }
    }
  }

  if (!result.response.ok) {
    if (
      result.response.status === 401 &&
      currentToken &&
      canAttemptAutoRefresh(path)
    ) {
      clearStoredSessionForFailedToken(currentToken, path);
    }
    throwResponseError(result.response, result.payload, path);
  }

  const payload = result.payload as DataEnvelope<T> & {
    change_notice?: SavedChangeNotice;
  };
  if (path.startsWith('/operator/') && payload.change_notice?.contest_notice_id)
    recordSavedChangeNotice(
      tokenQueryIdentity(currentToken),
      payload.change_notice,
    );
  return payload.data as T;
}

/** Download protected binary data with the same session refresh as JSON APIs. */
export async function apiBlobRequest(
  path: string,
  token?: string,
): Promise<Blob> {
  let currentToken = preferredStoredTokenForRequest(path, token);
  const send = () =>
    fetch(`${API_BASE_URL}${path}`, {
      credentials: 'include',
      cache: 'no-store',
      headers: currentToken ? { authorization: `Bearer ${currentToken}` } : {},
    });
  let response = await send();
  if (!response.ok && typeof response.clone === 'function')
    rejectSuspendedAccount(
      response,
      await response
        .clone()
        .json()
        .catch(() => null),
      currentToken,
    );
  const expiredSession = await expiredParticipantSessionResponse(
    path,
    currentToken,
    response.status,
  );
  if (expiredSession) response = expiredSession.response;
  if (response.status === 401 && currentToken && canAttemptAutoRefresh(path)) {
    const refreshed = await tryRefreshTokenForRequest(currentToken, path);
    if (refreshed) {
      currentToken = refreshed;
      response = await send();
    }
  }
  if (!response.ok) {
    if (
      response.status === 401 &&
      currentToken &&
      canAttemptAutoRefresh(path)
    ) {
      clearStoredSessionForFailedToken(currentToken, path);
    }
    throwResponseError(
      response,
      response === expiredSession?.response
        ? expiredSession.payload
        : await response.json().catch(() => null),
      path,
    );
  }
  return response.blob();
}

export async function apiPageRequest<T>(
  path: string,
  token?: string,
  init?: RequestInit,
): Promise<ApiPagePayload<T>> {
  const release = protectFrontendWrite(init);
  try {
    return await performApiPageRequest<T>(path, token, init);
  } finally {
    release();
  }
}

async function performApiPageRequest<T>(
  path: string,
  token?: string,
  init?: RequestInit,
): Promise<ApiPagePayload<T>> {
  let currentToken = preferredStoredTokenForRequest(path, token);
  let result = await apiFetchRaw(path, currentToken, init);
  result =
    (await expiredParticipantSessionResponse(
      path,
      currentToken,
      result.response.status,
    )) ?? result;

  if (
    !result.response.ok &&
    result.response.status === 401 &&
    currentToken &&
    canAttemptAutoRefresh(path)
  ) {
    const refreshedToken = await tryRefreshTokenForRequest(currentToken, path);
    if (refreshedToken) {
      currentToken = refreshedToken;
      result = await apiFetchRaw(path, currentToken, init);
    }
  }

  if (!result.response.ok) {
    if (
      result.response.status === 401 &&
      currentToken &&
      canAttemptAutoRefresh(path)
    ) {
      clearStoredSessionForFailedToken(currentToken, path);
    }
    throwResponseError(result.response, result.payload, path);
  }

  const payload = result.payload as DataEnvelope<T>;
  return {
    data: (payload.data ?? []) as T,
    page: payload.page ?? {
      limit: 20,
      next_cursor: null,
      current_cursor: '0',
      total_count: 0,
    },
  };
}

function throwResponseError(
  response: Response,
  payload: unknown,
  path: string,
): never {
  const error = toApiError(response, payload);
  reportParticipantAccessBlocked(path, error);
  throw error;
}
