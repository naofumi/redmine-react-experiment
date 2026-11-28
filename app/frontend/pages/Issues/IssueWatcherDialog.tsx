import { useEffect, useRef, useState } from 'react';
import type { RowActions } from './IssueRowMenu';

interface Candidate {
  id: number;
  name: string;
}

interface Candidates {
  users: Candidate[];
  nextOffset: number | null;
}

export default function IssueWatcherDialog({ source, submitUrl, labels, close }: {
  source: string;
  submitUrl: string;
  labels: RowActions['labels'];
  close: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [query, setQuery] = useState('');
  const [offset, setOffset] = useState(0);
  const [candidates, setCandidates] = useState<Candidates>({ users: [], nextOffset: null });
  const [selected, setSelected] = useState(new Map<number, string>());
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => { dialog.current?.showModal(); }, []);
  useEffect(() => {
    const request = new AbortController();
    setLoading(true);
    setError(false);
    const timer = window.setTimeout(async () => {
      const url = new URL(source, window.location.origin);
      url.searchParams.set('q', query.trim());
      url.searchParams.set('offset', String(offset));
      try {
        const response = await fetch(url, { headers: { Accept: 'application/json' }, signal: request.signal });
        if (!response.ok) throw new Error(String(response.status));

        const next: Candidates = await response.json();
        if (!request.signal.aborted) {
          setCandidates(current => offset ? { ...next, users: [...current.users, ...next.users] } : next);
        }
      } catch {
        if (!request.signal.aborted) setError(true);
      } finally {
        if (!request.signal.aborted) setLoading(false);
      }
    }, query ? 180 : 0);
    return () => { window.clearTimeout(timer); request.abort(); };
  }, [offset, query, source]);

  function toggle(user: Candidate) {
    setSelected(current => {
      const next = new Map(current);
      if (next.has(user.id)) next.delete(user.id);
      else next.set(user.id, user.name);
      return next;
    });
  }

  async function submit() {
    if (submitting || selected.size === 0) return;
    const data = new FormData();
    selected.forEach((_name, id) => data.append('watcher[user_ids][]', String(id)));
    const token = document.querySelector<HTMLMetaElement>('meta[name="csrf-token"]')?.content ?? '';
    setSubmitting(true);
    setError(false);
    try {
      const response = await fetch(submitUrl, {
        method: 'POST', body: data, headers: { Accept: 'application/json', 'X-CSRF-Token': token },
      });
      if (!response.ok) throw new Error(String(response.status));
      close();
    } catch {
      setError(true);
      setSubmitting(false);
    }
  }

  const visible = candidates.users.filter(user => !selected.has(user.id));
  return (
    <dialog ref={dialog} className="issue-watchers-dialog" aria-labelledby="issue-watchers-title" onCancel={close}>
      <h3 id="issue-watchers-title">{labels.watchers}</h3>
      <form onSubmit={event => { event.preventDefault(); void submit(); }}>
        <p><label>{labels.watcherSearch}{' '}
          <input value={query} autoFocus onChange={event => {
            setQuery(event.target.value);
            setOffset(0);
            setCandidates({ users: [], nextOffset: null });
          }} />
        </label></p>
        <div className="issue-watcher-candidates">
          {Array.from(selected, ([id, name]) => (
            <label key={id}><input type="checkbox" checked onChange={() => toggle({ id, name })} /> {name}</label>
          ))}
          {visible.map(user => (
            <label key={user.id}><input type="checkbox" checked={false} onChange={() => toggle(user)} /> {user.name}</label>
          ))}
        </div>
        {loading && <p role="status">{labels.loading}</p>}
        {error && <p role="alert">{labels.error}</p>}
        {!loading && !error && visible.length === 0 && selected.size === 0 && <p>{labels.empty}</p>}
        {candidates.nextOffset !== null && (
          <button type="button" disabled={loading} onClick={() => setOffset(candidates.nextOffset!)}>{labels.more}</button>
        )}
        <p className="buttons">
          <button type="submit" disabled={submitting || selected.size === 0}>{labels.add}</button>{' '}
          <button type="button" onClick={close}>{labels.cancel}</button>
        </p>
      </form>
    </dialog>
  );
}
