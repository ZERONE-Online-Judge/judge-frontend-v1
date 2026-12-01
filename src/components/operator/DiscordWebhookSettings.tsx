import { useId, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import InterfaceIcon from '@/components/common/InterfaceIcon';
import { tokenQueryIdentity } from '@/domains/identityAccess/queryIdentity';
import {
  addContestDiscordWebhook,
  deleteContestDiscordWebhook,
  listContestDiscordWebhooks,
  testContestDiscordWebhook,
  updateContestDiscordWebhook,
  type ContestDiscordWebhook,
} from '@/domains/serviceCommunication/api';
import { formatUserApiError } from '@/shared/api/errors';
import { useFrontendUpdateBlocker } from '@/shared/hooks/useFrontendUpdateBlocker';
import ModalDialog, { ModalButton } from '@/shared/ui/ModalDialog';
import useConfirmation from '@/shared/ui/useConfirmation';

type DiscordWebhookSettingsProps = { contestId: string; token: string };

export default function DiscordWebhookSettings(
  props: DiscordWebhookSettingsProps,
) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        className="operator-action operator-action--secondary gap-2"
        onClick={() => setOpen(true)}
      >
        <InterfaceIcon name="link" />
        Discord 알림
      </button>
      {open ? (
        <DiscordWebhookDialog {...props} onClose={() => setOpen(false)} />
      ) : null}
    </>
  );
}

type WebhookEdit = 'new' | ContestDiscordWebhook;
type WebhookChange =
  | { kind: 'add' }
  | { kind: 'edit' | 'delete'; webhookId: string };

const WEBHOOK_LIMIT = 10;

function DiscordWebhookDialog({
  contestId,
  token,
  onClose,
}: DiscordWebhookSettingsProps & { onClose: () => void }) {
  const id = useId();
  const nameInput = useRef<HTMLInputElement>(null);
  const urlInput = useRef<HTMLInputElement>(null);
  const testInFlight = useRef(false);
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState<WebhookEdit | null>(null);
  const [feedback, setFeedback] = useState('');
  const { confirm, dialog } = useConfirmation();
  const queryKey = [
    'operator',
    'board-discord-webhooks',
    contestId,
    tokenQueryIdentity(token),
  ];
  const destinations = useQuery({
    queryKey,
    queryFn: () => listContestDiscordWebhooks(contestId, token),
    retry: false,
    refetchOnMount: 'always',
  });
  const sendTest = useMutation({
    networkMode: 'always',
    retry: false,
    mutationFn: (webhookId: string) =>
      testContestDiscordWebhook(contestId, token, webhookId),
    onSettled: () => {
      testInFlight.current = false;
    },
  });
  const change = useMutation({
    networkMode: 'always',
    // Read the password input on submit so the secret stays out of query state.
    mutationFn: async (action: WebhookChange) => {
      if (action.kind === 'delete') {
        await deleteContestDiscordWebhook(contestId, token, action.webhookId);
        return;
      }
      const name = nameInput.current?.value.trim() ?? '';
      const webhookUrl = urlInput.current?.value.trim() ?? '';
      if (action.kind === 'add') {
        return addContestDiscordWebhook(contestId, token, {
          name,
          webhook_url: webhookUrl,
        });
      }
      return updateContestDiscordWebhook(contestId, token, action.webhookId, {
        name,
        ...(webhookUrl && { webhook_url: webhookUrl }),
      });
    },
    onSuccess: async (saved, action) => {
      if (action.kind !== 'add' && sendTest.variables === action.webhookId) {
        sendTest.reset();
      }
      queryClient.setQueryData<typeof destinations.data>(
        queryKey,
        (previous) => {
          const webhooks = previous?.webhooks ?? [];
          if (action.kind === 'delete') {
            return {
              webhooks: webhooks.filter(
                (item) => item.webhook_id !== action.webhookId,
              ),
            };
          }
          if (!saved) return previous;
          return {
            webhooks:
              action.kind === 'add'
                ? [...webhooks, saved]
                : webhooks.map((item) =>
                    item.webhook_id === saved.webhook_id ? saved : item,
                  ),
          };
        },
      );
      if (
        action.kind !== 'delete' ||
        (editing &&
          editing !== 'new' &&
          editing.webhook_id === action.webhookId)
      ) {
        setEditing(null);
      }
      setFeedback(
        action.kind === 'delete'
          ? 'Discord 웹훅 연결을 해제했습니다.'
          : 'Discord 웹훅을 저장했습니다.',
      );
      await queryClient.invalidateQueries({ queryKey, exact: true });
    },
  });
  const pending = change.isPending || sendTest.isPending;
  useFrontendUpdateBlocker(pending, 'operation');

  const webhooks = destinations.data?.webhooks ?? [];
  const canChange =
    Boolean(destinations.data) &&
    !destinations.isFetching &&
    !destinations.isError &&
    !pending;
  const reachedLimit = webhooks.length >= WEBHOOK_LIMIT;

  function openEditor(destination: WebhookEdit | null) {
    change.reset();
    setFeedback('');
    setEditing(destination);
  }

  function testWebhook(webhookId: string) {
    if (!canChange || testInFlight.current) return;
    testInFlight.current = true;
    sendTest.mutate(webhookId);
  }

  async function disconnect(destination: ContestDiscordWebhook) {
    if (
      await confirm(
        `“${destination.name}” 채널의 대회 일정과 질문 알림을 중단합니다.`,
        {
          title: 'Discord 연결 해제',
          confirmLabel: '연결 해제',
        },
      )
    ) {
      setFeedback('');
      change.mutate({ kind: 'delete', webhookId: destination.webhook_id });
    }
  }

  return (
    <>
      <ModalDialog
        title="Discord 알림"
        description="연결한 Discord 채널에 대회 일정과 새 게시판 질문을 알립니다."
        icon={<InterfaceIcon name="link" />}
        onClose={pending ? undefined : onClose}
        footer={
          editing ? (
            <>
              <ModalButton disabled={pending} onClick={() => openEditor(null)}>
                취소
              </ModalButton>
              <ModalButton
                tone="primary"
                type="submit"
                form={`${id}-form`}
                disabled={!canChange || (editing === 'new' && reachedLimit)}
              >
                {change.isPending ? '처리 중…' : '웹훅 저장'}
              </ModalButton>
            </>
          ) : (
            <ModalButton
              tone="primary"
              disabled={!canChange || reachedLimit}
              onClick={() => openEditor('new')}
            >
              웹훅 추가
            </ModalButton>
          )
        }
      >
        <div className="grid gap-4">
          <div className="grid gap-1.5 rounded-lg bg-slate-50 p-3 text-sm text-slate-700">
            <p>
              프리즈·종료 미리알림은 대회 설정의 프레젠테이션 일정 알림을
              따릅니다.
            </p>
            <p>
              제목, 본문, 질문자 이름, 팀 이름과 운영 게시판 링크를 전송합니다.
            </p>
            <p>
              비공개 질문도 전송되므로 대회 운영진만 볼 수 있는 Discord 채널에
              연결해 주세요.
            </p>
          </div>
          <section aria-labelledby={`${id}-destinations`}>
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
              <h3
                className="font-medium text-slate-700"
                id={`${id}-destinations`}
              >
                연결한 웹훅
              </h3>
              {destinations.data ? (
                <span className="text-sm text-slate-600">
                  {webhooks.length} / {WEBHOOK_LIMIT}개
                </span>
              ) : null}
            </div>
            {destinations.isPending ? (
              <p role="status" className="mt-2 text-sm text-slate-600">
                웹훅을 불러오는 중입니다.
              </p>
            ) : null}
            {destinations.isError ? (
              <p role="alert" className="mt-2 text-sm text-rose-700">
                {formatUserApiError(
                  destinations.error,
                  '웹훅을 불러오지 못했습니다.',
                )}{' '}
                <button
                  type="button"
                  className="font-semibold underline"
                  onClick={() => void destinations.refetch()}
                >
                  다시 시도
                </button>
              </p>
            ) : null}
            {destinations.data && !webhooks.length ? (
              <p className="mt-2 text-sm text-slate-600">
                연결한 웹훅이 없습니다.
              </p>
            ) : null}
            {webhooks.length ? (
              <ul className="mt-2 divide-y divide-slate-200 rounded-lg border border-slate-200">
                {webhooks.map((destination) => (
                  <li
                    key={destination.webhook_id}
                    className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-3 py-2.5"
                  >
                    <span className="min-w-0 flex-1 text-sm font-medium break-words text-slate-800">
                      {destination.name}
                    </span>
                    <div className="flex flex-wrap gap-1">
                      <button
                        type="button"
                        aria-label={`${destination.name} 테스트 발송`}
                        className="rounded px-2 py-1 text-sm font-medium text-indigo-700 hover:bg-indigo-50 disabled:opacity-50"
                        disabled={!canChange}
                        onClick={() => testWebhook(destination.webhook_id)}
                      >
                        {sendTest.variables === destination.webhook_id &&
                        sendTest.isPending
                          ? '발송 중…'
                          : '테스트 발송'}
                      </button>
                      <button
                        type="button"
                        aria-label={`${destination.name} 수정`}
                        className="rounded px-2 py-1 text-sm font-medium text-indigo-700 hover:bg-indigo-50 disabled:opacity-50"
                        disabled={!canChange}
                        onClick={() => openEditor(destination)}
                      >
                        수정
                      </button>
                      <button
                        type="button"
                        aria-label={`${destination.name} 연결 해제`}
                        className="rounded px-2 py-1 text-sm font-medium text-slate-600 hover:bg-slate-100 disabled:opacity-50"
                        disabled={!canChange}
                        onClick={() => void disconnect(destination)}
                      >
                        연결 해제
                      </button>
                    </div>
                    {sendTest.variables === destination.webhook_id &&
                    sendTest.isSuccess ? (
                      <p
                        role="status"
                        className="basis-full text-sm text-emerald-800"
                      >
                        {destination.name} 웹훅으로 테스트 메시지를 보냈습니다.
                      </p>
                    ) : null}
                    {sendTest.variables === destination.webhook_id &&
                    sendTest.isError ? (
                      <p
                        role="alert"
                        className="basis-full text-sm text-rose-700"
                      >
                        <span className="font-medium">{destination.name}</span>{' '}
                        {formatUserApiError(
                          sendTest.error,
                          '테스트 메시지를 보내지 못했습니다.',
                        )}
                      </p>
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : null}
          </section>
          {editing ? (
            <form
              key={editing === 'new' ? 'new' : editing.webhook_id}
              id={`${id}-form`}
              className="grid gap-3 border-t border-slate-200 pt-4"
              onSubmit={(event) => {
                event.preventDefault();
                const name = nameInput.current;
                if (!canChange || !name) return;
                if (!name.value.trim()) {
                  name.setCustomValidity('웹훅 이름을 입력해 주세요.');
                  name.reportValidity();
                  return;
                }
                if (editing === 'new' && reachedLimit) return;
                if (editing === 'new' && !urlInput.current?.value.trim()) {
                  urlInput.current?.setCustomValidity(
                    'Discord 웹훅 URL을 입력해 주세요.',
                  );
                  urlInput.current?.reportValidity();
                  return;
                }
                setFeedback('');
                change.mutate(
                  editing === 'new'
                    ? { kind: 'add' }
                    : { kind: 'edit', webhookId: editing.webhook_id },
                );
              }}
            >
              <div>
                <label
                  htmlFor={`${id}-name`}
                  className="block font-medium text-slate-700"
                >
                  웹훅 이름
                </label>
                <input
                  id={`${id}-name`}
                  ref={nameInput}
                  type="text"
                  autoComplete="off"
                  onInput={(event) => event.currentTarget.setCustomValidity('')}
                  defaultValue={editing === 'new' ? '' : editing.name}
                  maxLength={80}
                  required
                  disabled={!canChange}
                  className="mt-2 w-full min-w-0 rounded-lg border border-slate-300 px-3 py-2.5 text-sm disabled:bg-slate-50"
                  placeholder="예: 대회 운영진 채널"
                />
              </div>
              <div>
                <label
                  htmlFor={`${id}-url`}
                  className="block font-medium text-slate-700"
                >
                  Discord 웹훅 URL
                </label>
                <input
                  id={`${id}-url`}
                  ref={urlInput}
                  type="password"
                  inputMode="url"
                  autoComplete="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  onInput={(event) => event.currentTarget.setCustomValidity('')}
                  maxLength={512}
                  required={editing === 'new'}
                  disabled={!canChange}
                  aria-describedby={`${id}-help`}
                  className="mt-2 w-full min-w-0 rounded-lg border border-slate-300 px-3 py-2.5 text-sm disabled:bg-slate-50"
                  placeholder={
                    editing === 'new'
                      ? 'https://discord.com/api/webhooks/…'
                      : '새 웹훅 URL'
                  }
                />
                <p className="mt-2 text-sm text-slate-600" id={`${id}-help`}>
                  {editing === 'new' ? (
                    <>
                      Discord 채널에서 만든 웹훅의 URL을 붙여넣으세요.{' '}
                      <a
                        className="font-semibold text-indigo-700 underline underline-offset-2"
                        href="https://support.discord.com/hc/ko/articles/228383668"
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        Discord 설정 도움말
                      </a>
                    </>
                  ) : (
                    '빈칸으로 두면 기존 URL을 사용합니다.'
                  )}
                </p>
              </div>
            </form>
          ) : null}
          {change.isError ? (
            <p role="alert" className="text-sm text-rose-700">
              {formatUserApiError(
                change.error,
                change.variables?.kind === 'delete'
                  ? '웹훅 연결을 해제하지 못했습니다.'
                  : '웹훅을 저장하지 못했습니다.',
              )}
            </p>
          ) : null}
          {feedback ? (
            <p role="status" className="text-sm text-emerald-800">
              {feedback}
            </p>
          ) : null}
        </div>
      </ModalDialog>
      {dialog}
    </>
  );
}
