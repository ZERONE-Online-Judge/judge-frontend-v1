import {
  contestEditorTools,
  type ContestEditorTools,
} from '@/domains/contestAdministration/editorTools';
import {
  languageServicePrincipal,
  type LanguageServiceBinding,
  type LanguageServiceSession,
} from '@zoj/code-editor';
import { apiRequest } from '@/shared/api/client';
import { languageProfile } from '@/shared/judgeCatalog';

export function contestLanguageService({
  contestId,
  problemId,
  draftKey,
  profileId,
  accountId,
  credential,
  getToken,
  enabled,
  editorTools,
}: {
  contestId: string;
  problemId: string;
  draftKey: string;
  profileId: string;
  accountId?: string | null;
  credential?: string;
  getToken: () => Promise<string | undefined>;
  enabled: boolean;
  editorTools?: ContestEditorTools;
}): LanguageServiceBinding | undefined {
  if (
    import.meta.env.VITE_LSP_ENABLED !== 'true' ||
    !enabled ||
    !contestEditorTools(editorTools).lspEnabled
  )
    return undefined;
  const profile = languageProfile(profileId);
  const identity = languageServicePrincipal(accountId, credential);
  if (!profile || !identity) return undefined;
  return {
    identity,
    contextKey: JSON.stringify(['contest', contestId, problemId, draftKey]),
    profileId: profile.id,
    languageId: profile.monacoLanguage,
    sourceName: profile.sourceName,
    async createSession({ profileId, sessionId, signal }) {
      const token = await getToken();
      signal.throwIfAborted();
      if (!token) throw new Error('No authorized language service session');
      return apiRequest<LanguageServiceSession>(
        `/contests/${encodeURIComponent(contestId)}/problems/${encodeURIComponent(problemId)}/language-service/session`,
        token,
        {
          method: 'POST',
          signal,
          body: JSON.stringify({
            profileId,
            ...(sessionId ? { sessionId } : {}),
          }),
        },
      );
    },
  };
}
