import { useCallback, useEffect, useRef, useState } from 'react';
import { apiRequest, errorText } from '../lib/api';
import { formatDateTime } from '../lib/format';
import type { SectionId } from '../lib/types';
import { Button } from './Button';
import { Icon } from './Icon';

type NoticeSection = Extract<SectionId, 'history' | 'reviews' | 'documents' | 'milestones'>;

interface Notice {
  id: string;
  data: { title: string; message: string; section: NoticeSection };
  created_at: string;
  read_at: string | null;
}

interface NoticeList {
  items: Notice[];
  unread_count: number;
}

export function NotificationsMenu({ onNavigate }: { onNavigate: (section: SectionId) => void }) {
  const [list, setList] = useState<NoticeList | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const details = useRef<HTMLDetailsElement>(null);
  const trigger = useRef<HTMLElement>(null);
  const latestRequest = useRef(0);
  const unread = list?.unread_count ?? 0;

  const refresh = useCallback(async (signal?: AbortSignal) => {
    const request = ++latestRequest.current;
    try {
      const notices = await apiRequest<NoticeList>('/notifications', { signal });
      if (!signal?.aborted && request === latestRequest.current) {
        setList(notices);
        setError('');
      }
    } catch (failure) {
      if (!signal?.aborted && request === latestRequest.current) setError(errorText(failure));
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    function update() {
      void refresh(controller.signal);
    }
    update();
    const poll = window.setInterval(update, 15_000);
    window.addEventListener('focus', update);
    return () => {
      controller.abort();
      window.clearInterval(poll);
      window.removeEventListener('focus', update);
    };
  }, [refresh]);

  async function markRead(notice?: Notice) {
    setBusy(true);
    setError('');
    try {
      if (!notice || !notice.read_at) {
        const path = notice ? '/notifications/' + notice.id + '/read' : '/notifications/read-all';
        await apiRequest(path, { method: 'PATCH' });
      }
      if (notice) {
        if (details.current) details.current.open = false;
        onNavigate(notice.data.section);
      }
      await refresh();
    } catch (failure) {
      setError(errorText(failure));
    } finally {
      setBusy(false);
    }
  }

  return (
    <details
      ref={details}
      className="relative"
      onKeyDown={(event) => {
        if (event.key === 'Escape' && details.current?.open) {
          details.current.open = false;
          trigger.current?.focus();
        }
      }}
    >
      <summary
        ref={trigger}
        aria-label={unread ? 'Notifications, ' + unread + ' unread' : 'Notifications'}
        className="relative flex size-10 cursor-pointer list-none items-center justify-center rounded-control text-ink-muted transition-colors hover:bg-surface-2 hover:text-ink [&::-webkit-details-marker]:hidden"
      >
        <Icon name="bell" size={19} />
        {unread > 0 && (
          <span
            aria-hidden="true"
            className="absolute top-0 right-0 flex min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold text-on-primary"
          >
            {Math.min(unread, 99)}
            {unread > 99 ? '+' : ''}
          </span>
        )}
      </summary>
      <section
        aria-label="Recent notifications"
        className="fixed inset-x-4 top-14 z-50 mt-2 overflow-hidden rounded-panel border border-line bg-surface shadow-panel sm:absolute sm:inset-x-auto sm:top-full sm:right-0 sm:w-88"
      >
        <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-2">
          <h2 className="text-small font-semibold text-ink">Notifications</h2>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={busy || unread === 0}
            onClick={() => void markRead()}
          >
            Mark all read
          </Button>
        </div>
        {error && (
          <p role="alert" className="px-4 py-2 text-small text-danger">
            {error}
          </p>
        )}
        {!list && !error && (
          <p role="status" className="px-4 py-4 text-small text-ink-muted">
            Loading notifications…
          </p>
        )}
        {list?.items.length === 0 && (
          <p className="px-4 py-4 text-small text-ink-muted">You have no notifications yet.</p>
        )}
        {!!list?.items.length && (
          <ul className="max-h-[min(65vh,26rem)] divide-y divide-line overflow-y-auto">
            {list.items.map((notice) => (
              <li key={notice.id}>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void markRead(notice)}
                  className="flex w-full items-start gap-2 px-4 py-3 text-left hover:bg-surface-2 focus-visible:bg-surface-2 focus-visible:outline-2 focus-visible:outline-focus"
                >
                  <span
                    aria-hidden="true"
                    className={
                      'mt-1.5 size-2 shrink-0 rounded-full ' +
                      (notice.read_at ? 'bg-transparent' : 'bg-primary')
                    }
                  />
                  <span className="min-w-0">
                    <span className="block text-small font-semibold text-ink">
                      {!notice.read_at && <span className="sr-only">Unread </span>}
                      {notice.data.title}
                    </span>
                    <span className="mt-0.5 block wrap-break-word text-small text-ink-muted">
                      {notice.data.message}
                    </span>
                    <span className="mt-1 block text-micro text-ink-muted">
                      {formatDateTime(notice.created_at)}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </details>
  );
}
