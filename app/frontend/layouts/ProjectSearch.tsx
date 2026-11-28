import { Fragment, useEffect, useState } from 'react';
import { Icon } from './ChromeControls';
import QuickSearchInput, { type SearchSources } from './QuickSearchInput';

interface ProjectLink {
  name: string;
  href: string;
  selected?: boolean;
}

interface ProjectGroup {
  label: string;
  projects: ProjectLink[];
}

interface JumpBox {
  label: string;
  allLabel: string;
  allUrl: string;
  searchUrl: string;
  resultLabel: string;
  emptyLabel: string;
  groups: ProjectGroup[];
}

export interface Search {
  label: string;
  url: string;
  link: string;
  scope: string | null;
  section: string | null;
  searchKey: string | null;
  inputKey: string | null;
  icon: string;
  jump: JumpBox;
  suggestions: SearchSources;
}

export function SearchForm({ search, mobile = false }: { search: Search; mobile?: boolean }) {
  const inputId = mobile ? 'flyout-search' : 'q';
  return (
    <form action={search.url} method="get">
      {search.scope && <input type="hidden" name="scope" value={search.scope} />}
      {search.section && <input type="hidden" name={search.section} value="1" />}
      <label htmlFor={inputId} className={mobile ? 'search-magnifier search-magnifier--flyout' : undefined}>
        {mobile
          ? <Icon href={search.icon} />
          : <a href={search.link} accessKey={search.searchKey ?? undefined}>{search.label}</a>}
      </label>
      <QuickSearchInput id={inputId} label={search.label} sources={search.suggestions}
        placeholder={mobile ? search.label : undefined} accessKey={mobile ? undefined : search.inputKey ?? undefined} />
    </form>
  );
}

export default function ProjectSearch({ search, projectName }: { search: Search; projectName: string }) {
  const { jump } = search;
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<{ query: string; projects: ProjectLink[] }>();
  const term = query.trim();

  useEffect(() => {
    if (!open || !term) return;
    const request = new AbortController();
    const timer = window.setTimeout(async () => {
      const url = new URL(jump.searchUrl, window.location.origin);
      url.searchParams.set('q', term);
      try {
        const response = await fetch(url, { headers: { Accept: 'application/json' }, signal: request.signal });
        if (response.ok) setResults({ query: term, projects: await response.json() });
      } catch {
        // The locally available projects remain usable if the request fails.
      }
    }, 150);
    return () => { window.clearTimeout(timer); request.abort(); };
  }, [jump.searchUrl, open, term]);

  const localMatches = () => jump.groups.flatMap(group => group.projects)
    .filter(project => project.name.toLocaleLowerCase().includes(term.toLocaleLowerCase()));
  const matches = results?.query === term ? results.projects : localMatches();
  const groups = term ? [{ label: jump.resultLabel, projects: matches }] : jump.groups;

  return (
    <div id="quick-search">
      <SearchForm search={search} />
      <details id="project-jump" className={`drdn${open ? ' expanded' : ''}`} onToggle={event => {
        const expanded = event.currentTarget.open;
        setOpen(expanded);
        if (!expanded) setQuery('');
      }} onBlur={event => {
        if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false;
      }} onKeyDown={event => {
        if (event.key === 'Escape') {
          event.currentTarget.open = false;
          event.currentTarget.querySelector('summary')?.focus();
        }
      }}>
        <summary className="drdn-trigger" aria-label={jump.label}>{projectName}</summary>
        {open && (
          <div className="drdn-content">
            <div className="quick-search">
              <Icon href={search.icon} />
              <input id="projects-quick-search" type="text" className="autocomplete" autoComplete="off"
                autoFocus aria-label={jump.label} value={query} onChange={event => setQuery(event.target.value)} />
            </div>
            <div className="drdn-items projects selection">
              {groups.map(group => group.projects.length > 0 && (
                <Fragment key={group.label}>
                  <strong>{group.label}</strong>
                  {group.projects.map(project => <a key={project.href} href={project.href}
                    className={project.selected ? 'selected' : undefined}>{project.name}</a>)}
                </Fragment>
              ))}
              {term && matches.length === 0 && <span>{jump.emptyLabel}</span>}
            </div>
            <div className="drdn-items all-projects selection"><a href={jump.allUrl}>{jump.allLabel}</a></div>
          </div>
        )}
      </details>
    </div>
  );
}
