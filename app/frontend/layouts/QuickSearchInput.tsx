import { useEffect, useRef, useState } from 'react';

export interface SearchSources {
  issues: string;
  wiki_pages: string;
}

interface Suggestion {
  id: number;
  label: string;
  value: number | string;
}

function searchToken(value: string, caret: number) {
  const match = value.slice(0, caret).match(/(?:^|\s)(#{1,2}|\[\[)(\S*)$/);
  if (!match) return null;

  const [, prefix, query] = match;
  return { prefix, query, start: caret - prefix.length - query.length, end: caret };
}

export default function QuickSearchInput({ id, label, placeholder, accessKey, sources }: {
  id: string;
  label: string;
  placeholder?: string;
  accessKey?: string;
  sources: SearchSources;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [value, setValue] = useState('');
  const [caret, setCaret] = useState(0);
  const [focused, setFocused] = useState(false);
  const [dismissed, setDismissed] = useState('');
  const [results, setResults] = useState<{ key: string; options: Suggestion[] }>();
  const [active, setActive] = useState(0);
  const token = searchToken(value, caret);
  const key = token ? `${token.start}:${token.prefix}${token.query}` : '';
  const source = token?.prefix === '[[' ? sources.wiki_pages : sources.issues;
  const query = token?.query;
  const showing = focused && key !== '' && key !== dismissed;
  const options = showing && results?.key === key ? results.options : [];
  const listbox = `${id}-suggestions`;

  useEffect(() => {
    if (!showing || query === undefined) return;
    const request = new AbortController();
    const timer = window.setTimeout(async () => {
      const url = new URL(source, window.location.origin);
      url.searchParams.set('q', query);
      try {
        const response = await fetch(url, { headers: { Accept: 'application/json' }, signal: request.signal });
        if (!response.ok) return;

        const suggestions: Suggestion[] = await response.json();
        if (!request.signal.aborted) {
          setResults({ key, options: suggestions.filter((item, position, all) => all.findIndex(other => other.id === item.id) === position) });
          setActive(0);
        }
      } catch {
        // The ordinary search form remains available.
      }
    }, 160);
    return () => { window.clearTimeout(timer); request.abort(); };
  }, [showing, source, query, key]);

  function choose(suggestion: Suggestion) {
    if (!token) return;
    const replacement = token.prefix === '[[' ? `[[${suggestion.value}]] ` : `${token.prefix}${suggestion.id} `;
    const nextCaret = token.start + replacement.length;
    setValue(value.slice(0, token.start) + replacement + value.slice(token.end));
    setCaret(nextCaret);
    setDismissed(key);
    window.requestAnimationFrame(() => input.current?.setSelectionRange(nextCaret, nextCaret));
  }

  return (
    <span className="quick-search-input">
      <input ref={input} id={id} name="q" type="text" className="small" role="combobox"
        aria-label={label} aria-autocomplete="list" aria-expanded={options.length > 0}
        aria-controls={options.length ? listbox : undefined}
        aria-activedescendant={options.length ? `${listbox}-${active}` : undefined}
        autoComplete="off" placeholder={placeholder} accessKey={accessKey} value={value}
        onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
        onChange={event => {
          setDismissed('');
          setValue(event.target.value);
          setCaret(event.target.selectionStart ?? event.target.value.length);
        }}
        onSelect={event => setCaret(event.currentTarget.selectionStart ?? event.currentTarget.value.length)}
        onKeyDown={event => {
          if (event.key === 'Escape' && showing) {
            setDismissed(key);
            return;
          }
          if (options.length === 0) return;

          if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault();
            const direction = event.key === 'ArrowDown' ? 1 : -1;
            setActive((active + direction + options.length) % options.length);
          } else if (event.key === 'Enter' || event.key === 'Tab') {
            event.preventDefault();
            choose(options[active]);
          }
        }} />
      {options.length > 0 && (
        <ul id={listbox} className="quick-search-suggestions" role="listbox" aria-label={label}>
          {options.map((suggestion, index) => (
            <li id={`${listbox}-${index}`} key={suggestion.id} role="option" aria-selected={active === index}
              onMouseDown={event => event.preventDefault()} onMouseEnter={() => setActive(index)}
              onClick={() => choose(suggestion)}>
              {suggestion.label}
            </li>
          ))}
        </ul>
      )}
    </span>
  );
}
