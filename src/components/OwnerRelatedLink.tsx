import { useEffect, useRef, useState } from 'react';
import {
  ownerRelatedLink,
  type RelatedLinkOperation,
  type RelatedLinkState,
} from '../services/relatedLinks';
import {
  normalizeRelatedUrl,
  RELATED_URL_MAX_LENGTH,
} from '../features/relatedUrl';
import { RelatedSiteLink } from './RelatedSiteLink';

export function OwnerRelatedLink({
  uid,
  id,
}: {
  uid: string;
  id: number;
}) {
  const [state, setState] = useState<RelatedLinkState | null>(null);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  const operation = useRef<RelatedLinkOperation | null>(null);
  const request = useRef<AbortController | null>(null);
  const pending = useRef(false);

  async function run(save: boolean, remove = false) {
    if (pending.current) return;

    pending.current = true;
    setBusy(true);
    setMessage('');

    const c = new AbortController();
    request.current = c;

    try {
      if (save && !operation.current) {
        if (!state) {
          throw Error('URLの状態を先に確認してください。');
        }

        operation.current = {
          treasureId: id,
          url: remove ? null : normalizeRelatedUrl(draft),
          expectedRevision: state.revision,
          operationId: crypto.randomUUID(),
        };
      }

      const deleting = save && operation.current?.url === null;

      const next = await ownerRelatedLink(
        uid,
        id,
        c.signal,
        save ? operation.current! : undefined,
      );

      if (c.signal.aborted) return;

      setState(next);
      setDraft(next.url ?? '');
      operation.current = null;

      setMessage(
        save
          ? deleting && next.url === null
            ? '関連URLを削除しました。'
            : '関連URLを保存しました。公開状態と同意は変更していません。'
          : '',
      );
    } catch (e) {
      if (!c.signal.aborted) {
        setMessage(
          e instanceof Error
            ? e.message
            : 'URLを確認できません。同じ操作を再試行してください。',
        );
      }
    } finally {
      if (!c.signal.aborted) {
        pending.current = false;
        setBusy(false);
      }
    }
  }

  useEffect(() => {
    void run(false);

    return () => {
      request.current?.abort();
      pending.current = false;
    };
  }, [uid, id]);

  function deleteUrl() {
    if (busy || operation.current || !state?.url) return;

    const confirmed = window.confirm(
      '関連URLを削除しますか？\n宝物・写真・公開状態は変更されません。',
    );

    if (confirmed) {
      void run(true, true);
    }
  }

  return (
    <section aria-label="関連URLの編集">
      <h4>関連URL（任意）</h4>

      <p>
        公開中の投稿では、このURLも他の利用者に表示されます。
        URLを保存しても公開状態は変わりません。
      </p>

      {state && (
        <>
          <RelatedSiteLink url={state.url} />

          <label>
            関連URL
            <input
              type="url"
              placeholder="https://..."
              maxLength={RELATED_URL_MAX_LENGTH}
              value={draft}
              disabled={busy || !!operation.current}
              onChange={e => setDraft(e.target.value)}
            />
          </label>

          <p>削除する場合は空欄にして保存してください。</p>

          <button
            type="button"
            disabled={busy}
            onClick={() => void run(true)}
          >
            {operation.current
              ? '同じ保存を再試行'
              : 'URLを保存'}
          </button>

          {state.url && (
            <button
              type="button"
              disabled={busy || !!operation.current}
              onClick={deleteUrl}
              style={{
                color: '#b42318',
                borderColor: '#d9a09a',
                backgroundColor: '#fff1ef',
                margin: '4px',
              }}
            >
              URLを削除
            </button>
          )}
        </>
      )}

      <button
        type="button"
        disabled={busy}
        onClick={() => void run(false)}
      >
        URLの状態を再確認
      </button>

      {busy && <p role="status">確認中…</p>}
      {message && <p role="status">{message}</p>}
    </section>
  );
}