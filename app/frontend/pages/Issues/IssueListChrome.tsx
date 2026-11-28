import { Link } from '@inertiajs/react';
import { Fragment } from 'react';
import { Dropdown, Icon } from '../../layouts/ChromeControls';

interface Action {
  label: string;
  href: string;
  icon: string;
}

export interface Toolbar {
  newIssue: Action | null;
  actions: Action[];
  label: string;
  actionsIcon: string;
  clearLabel: string;
  clearIcon: string;
}

export interface QueryGroup {
  label: string;
  links: {
    label: string;
    href: string;
    description: string | null;
    active: boolean;
    default: boolean;
    clearUrl: string | null;
  }[];
}

export function IssueToolbar({ toolbar, classicLabel, classicUrl }: {
  toolbar: Toolbar;
  classicLabel: string;
  classicUrl: string;
}) {
  const { newIssue, actions } = toolbar;
  return (
    <div className="contextual issue-list-toolbar">
      <a href={classicUrl}>{classicLabel}</a>
      {newIssue && (
        <a href={newIssue.href} className="icon icon-add new-issue">
          <Icon href={newIssue.icon} /><span className="icon-label">{newIssue.label}</span>
        </a>
      )}
      <Dropdown label={toolbar.label} trigger={<Icon href={toolbar.actionsIcon} />}>
        <ul>{actions.map(action => (
          <li key={action.href}>
            <a href={action.href} className="icon">
              <Icon href={action.icon} /><span className="icon-label">{action.label}</span>
            </a>
          </li>
        ))}</ul>
      </Dropdown>
    </div>
  );
}

export function SavedQueries({ queries, clearLabel, clearIcon }: {
  queries: QueryGroup[];
  clearLabel: string;
  clearIcon: string;
}) {
  return queries.map(group => (
    <Fragment key={group.label}>
      <h3>{group.label}</h3>
      <ul className="queries">
        {group.links.map(query => (
          <li key={query.href}>
            <Link href={query.href} title={query.description ?? undefined}
              aria-current={query.active ? 'page' : undefined}
              className={`query${query.active ? ' selected' : ''}${query.default ? ' default' : ''}`}>
              {query.label}
            </Link>
            {query.clearUrl && (
              <Link href={query.clearUrl} className="icon-only icon-clear-query" title={clearLabel} aria-label={clearLabel}>
                <Icon href={clearIcon} />
              </Link>
            )}
          </li>
        ))}
      </ul>
    </Fragment>
  ));
}
