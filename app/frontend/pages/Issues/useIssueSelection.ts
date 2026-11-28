import { useRef, useState, type MouseEvent } from 'react';
import type { RowActions } from './IssueRowMenu';

export default function useIssueSelection(ids: number[], controls: RowActions) {
  const [selected, setSelected] = useState<Set<number>>(() => new Set());
  const [menu, setMenu] = useState<{ url: string; position: { x: number; y: number }; key: number }>();
  const anchor = useRef<number | undefined>(undefined);
  const menuKey = useRef(0);
  const allSelected = selected.size === ids.length;

  function toggle(id: number) {
    setSelected(current => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function select(id: number, event: MouseEvent) {
    if ((event.target as Element).closest('a, button, input, img')) return;
    const anchorIndex = anchor.current === undefined ? -1 : ids.indexOf(anchor.current);
    if (event.shiftKey && anchorIndex !== -1) {
      const index = ids.indexOf(id);
      const range = ids.slice(Math.min(index, anchorIndex), Math.max(index, anchorIndex) + 1);
      setSelected(current => new Set([...current, ...range]));
      window.getSelection()?.removeAllRanges();
    } else if (event.ctrlKey || event.metaKey) {
      toggle(id);
      window.getSelection()?.removeAllRanges();
    } else {
      setSelected(new Set([id]));
    }
    anchor.current = id;
  }

  function open(id: number, event: MouseEvent) {
    if (event.type === 'contextmenu' && (event.target as Element).closest('a')) return;
    event.preventDefault();
    const targets = selected.has(id) ? selected : new Set([id]);
    setSelected(targets);
    anchor.current = id;

    const url = new URL(controls.url, window.location.origin);
    targets.forEach(target => url.searchParams.append('ids[]', String(target)));
    controls.columns.forEach(column => url.searchParams.append('c[]', column));
    url.searchParams.set('back_url', controls.backUrl);
    const { left, bottom } = event.currentTarget.getBoundingClientRect();
    const position = event.detail === 0 && event.type === 'click'
      ? { x: left, y: bottom }
      : { x: event.clientX, y: event.clientY };
    setMenu({ url: url.href, position, key: ++menuKey.current });
  }

  function toggleAll() {
    anchor.current = undefined;
    setSelected(new Set(allSelected ? [] : ids));
  }

  return { selected, allSelected, menu, toggle, toggleAll, select, open, close: () => setMenu(undefined) };
}
