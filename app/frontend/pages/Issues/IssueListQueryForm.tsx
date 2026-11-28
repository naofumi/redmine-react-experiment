import { Link, router } from '@inertiajs/react';
import { useState, type ReactNode } from 'react';
import { Icon } from '../../layouts/ChromeControls';
import IssueListFilters, { type Filters } from './IssueListFilters';
import IssueListOptions, { type Options } from './IssueListOptions';

interface Action {
  href: string;
  label: string;
}

export interface QueryForm {
  action: string;
  clearUrl: string;
  sort: string;
  saved: boolean;
  type: string;
  management: { save?: Action; edit?: Action; delete?: Action; confirm?: string } | null;
  filters: Filters;
  options: Options;
  labels: Record<'filters' | 'options' | 'apply' | 'clear', string>;
  icons: Record<string, string>;
}

function QuerySection({ id, title, initiallyExpanded = false, icons, children }: {
  id: string;
  title: string;
  initiallyExpanded?: boolean;
  icons: Record<string, string>;
  children: ReactNode;
}) {
  const [expanded, setExpanded] = useState(initiallyExpanded);

  return (
    <fieldset id={id} className={`collapsible${expanded ? '' : ' collapsed'}`}>
      <legend>
        <button type="button" className="react-query-control icon" aria-expanded={expanded} aria-controls={`${id}-content`}
          onClick={() => setExpanded(!expanded)}>
          <Icon href={icons[expanded ? 'angle-down' : 'angle-right']} rtl={!expanded} />
          <span className="icon-label">{title}</span>
        </button>
      </legend>
      <div id={`${id}-content`} hidden={!expanded}>{children}</div>
    </fieldset>
  );
}

function submissionUrl(form: HTMLFormElement, destination: string) {
  const url = new URL(destination, window.location.origin);
  for (const [name, value] of new FormData(form)) {
    if (typeof value === 'string') url.searchParams.append(name, value);
  }
  return url;
}

export default function IssueListQueryForm({ data }: { data: QueryForm }) {
  const { icons, labels, management, clearUrl } = data;
  const [blocked, setBlocked] = useState(false);
  const deleteAction = management?.delete;

  return (
    <>
      <form id="query_form" action={data.action} method="get" onSubmit={event => {
        event.preventDefault();
        if (blocked) return;

        const url = submissionUrl(event.currentTarget, data.action);
        url.searchParams.set('ui', 'react');
        router.visit(url);
      }}>
        <input type="hidden" name="set_filter" value="1" />
        <input type="hidden" name="sort" value={data.sort} />
        <div id="query_form_with_buttons" className="hide-when-print">
          <div id="query_form_content">
            <QuerySection id="filters" title={labels.filters} initiallyExpanded={!data.saved} icons={icons}>
              <IssueListFilters data={data.filters} icons={icons} onBlockedChange={setBlocked} />
            </QuerySection>
            <QuerySection id="options" title={labels.options} icons={icons}>
              <IssueListOptions data={data.options} icons={icons} />
            </QuerySection>
          </div>
          <p className="buttons react-query-actions">
            <button type="submit" className="icon react-query-control" disabled={blocked}>
              <Icon href={icons.checked} /><span className="icon-label">{labels.apply}</span>
            </button>
            <Link href={clearUrl} className="icon">
              <Icon href={icons.reload} /><span className="icon-label">{labels.clear}</span>
            </Link>
            {management?.save && (
              <button type="button" className="icon react-query-control" disabled={blocked} onClick={event => {
                const form = event.currentTarget.form;
                if (!form || !management.save) return;

                const url = submissionUrl(form, management.save.href);
                url.searchParams.set('type', data.type);
                window.location.assign(url);
              }}>
                <Icon href={icons.save} /><span className="icon-label">{management.save.label}</span>
              </button>
            )}
            {management?.edit && (
              <a href={management.edit.href} className="icon">
                <Icon href={icons.edit} /><span className="icon-label">{management.edit.label}</span>
              </a>
            )}
            {deleteAction && (
              <button type="submit" form="delete_issue_query" className="icon react-query-control">
                <Icon href={icons.del} /><span className="icon-label">{deleteAction.label}</span>
              </button>
            )}
          </p>
        </div>
      </form>
      {deleteAction && (
        <form id="delete_issue_query" method="post" action={deleteAction.href} onSubmit={event => {
          if (management.confirm && !window.confirm(management.confirm)) event.preventDefault();
        }}>
          <input type="hidden" name="_method" value="delete" />
          <input type="hidden" name="authenticity_token"
            value={document.querySelector<HTMLMetaElement>('meta[name="csrf-token"]')?.content ?? ''} />
        </form>
      )}
    </>
  );
}
