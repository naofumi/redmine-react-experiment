import { router } from '@inertiajs/react';
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Icon } from '../../layouts/ChromeControls';
import IssueWatcherDialog from './IssueWatcherDialog';

export interface RowActions {
  url: string;
  backUrl: string;
  columns: string[];
  icon: string;
  submenuIcon: string;
  selectedIcon: string;
  labels: Record<
    'actions' | 'selectAll' | 'unselectAll' | 'loading' | 'error' | 'watcherSearch' | 'watchers' | 'add' | 'cancel' | 'more' | 'empty',
    string
  >;
}

interface MenuAction {
  label: string;
  href?: string;
  icon?: string | null;
  cssClass?: string;
  method?: string;
  disabled?: boolean;
  selected?: boolean;
  confirmation?: string;
  kind?: 'watch' | 'add-watchers' | 'copy-link' | 'visit' | null;
  submitUrl?: string;
  children?: MenuAction[];
}

interface Position { x: number; y: number }

function csrfToken() {
  return document.querySelector<HTMLMetaElement>('meta[name="csrf-token"]')?.content ?? '';
}

function NativeMutation({ action, children }: { action: MenuAction; children: ReactNode }) {
  return (
    <form action={action.href} method="post" onSubmit={event => {
      if (action.confirmation && !window.confirm(action.confirmation)) event.preventDefault();
    }}>
      <input type="hidden" name="authenticity_token" value={csrfToken()} />
      {action.method !== 'post' && <input type="hidden" name="_method" value={action.method} />}
      <button type="submit" className="issue-menu-link">{children}</button>
    </form>
  );
}

export default function IssueRowMenu({ url, position, controls, close }: {
  url: string;
  position: Position;
  controls: RowActions;
  close: () => void;
}) {
  const menu = useRef<HTMLDivElement>(null);
  const [actions, setActions] = useState<MenuAction[]>();
  const [error, setError] = useState(false);
  const [pending, setPending] = useState(false);
  const [expanded, setExpanded] = useState('');
  const [watchers, setWatchers] = useState<MenuAction>();
  const [location, setLocation] = useState(position);

  async function load(signal?: AbortSignal) {
    try {
      const response = await fetch(url, { headers: { Accept: 'application/json' }, signal });
      if (!response.ok) throw new Error(String(response.status));
      const items: MenuAction[] = await response.json();
      if (!signal?.aborted) setActions(items);
    } catch {
      if (!signal?.aborted) setError(true);
    }
  }

  useEffect(() => {
    const request = new AbortController();
    void load(request.signal);
    return () => request.abort();
  }, [url]);

  useLayoutEffect(() => {
    const bounds = menu.current?.getBoundingClientRect();
    if (!bounds) return;
    setLocation({
      x: Math.max(0, Math.min(position.x, window.innerWidth - bounds.width - 4)),
      y: Math.max(0, Math.min(position.y, window.innerHeight - bounds.height - 4)),
    });
  }, [position, actions, expanded, error]);

  useEffect(() => {
    if (watchers) return;
    function outside(event: PointerEvent) {
      if (!menu.current?.contains(event.target as Node)) close();
    }
    function escape(event: KeyboardEvent) {
      if (event.key === 'Escape') close();
    }
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', escape);
    };
  }, [close, watchers]);

  async function perform(action: MenuAction) {
    if (!action.href || pending) return;
    setError(false);
    if (action.kind === 'add-watchers') {
      setWatchers(action);
      return;
    }
    if (action.kind === 'visit') {
      router.visit(action.href);
      close();
      return;
    }

    setPending(true);
    try {
      if (action.kind === 'copy-link') {
        await navigator.clipboard.writeText(action.href);
        close();
      } else if (action.kind === 'watch') {
        const response = await fetch(action.href, {
          method: action.method, headers: { Accept: 'application/json', 'X-CSRF-Token': csrfToken() },
        });
        if (!response.ok) throw new Error(String(response.status));
        await load();
      }
    } catch {
      setError(true);
    } finally {
      setPending(false);
    }
  }

  function actionControl(action: MenuAction, content: ReactNode) {
    if (action.disabled || action.kind) {
      return (
        <button type="button" className="issue-menu-link" disabled={action.disabled || pending}
          onClick={() => void perform(action)}>{content}</button>
      );
    }
    if (action.method) return <NativeMutation action={action}>{content}</NativeMutation>;
    return <a className="issue-menu-link" href={action.href}>{content}</a>;
  }

  function renderActions(items: MenuAction[]) {
    return items.map((action, index) => {
      const key = `${action.label}-${index}`;
      if (action.children) {
        const open = expanded === key;
        return (
          <li key={key} className={action.cssClass}>
            <button type="button" className="issue-menu-link submenu" aria-expanded={open} onClick={() => setExpanded(open ? '' : key)}>
              <Icon href={controls.submenuIcon} rtl />{action.label}
            </button>
            {open && <ul>{renderActions(action.children)}</ul>}
          </li>
        );
      }

      const icon = action.selected ? controls.selectedIcon : action.icon;
      const content = <>{icon && <Icon href={icon} />}<span>{action.label}</span></>;
      return <li key={key} className={action.cssClass}>{actionControl(action, content)}</li>;
    });
  }

  if (watchers?.href && watchers.submitUrl) {
    return createPortal(
      <IssueWatcherDialog source={watchers.href} submitUrl={watchers.submitUrl} labels={controls.labels} close={close} />,
      document.body,
    );
  }

  return createPortal(
    <div ref={menu} id="context-menu" className="dropdown-content react-issue-menu"
      style={{ left: location.x, top: location.y }} aria-label={controls.labels.actions}>
      {!actions && !error && <p role="status">{controls.labels.loading}</p>}
      {error && <p role="alert">{controls.labels.error}</p>}
      {actions && <ul>{renderActions(actions)}</ul>}
    </div>,
    document.body,
  );
}
