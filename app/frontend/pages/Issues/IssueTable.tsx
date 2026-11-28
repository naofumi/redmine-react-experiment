import { Link } from '@inertiajs/react';
import { Fragment } from 'react';
import { Icon } from '../../layouts/ChromeControls';
import IssueRowMenu, { type RowActions } from './IssueRowMenu';
import useIssueSelection from './useIssueSelection';

interface Column {
  name: string;
  caption: string;
  cssClass: string;
  sort?: {
    href: string;
    title: string;
    cssClass: string | null;
    iconUrl: string | null;
  };
}

interface IssueRow {
  id: number;
  cssClass: string;
  level: number;
  cells: string[];
  blocks: { name: string; cssClass: string; caption: string | null; content: string }[];
}

interface Group {
  key: number;
  heading: { name: string; count: number | null; totals: string } | null;
  rows: IssueRow[];
}

export interface Table {
  tableClass: string;
  columns: Column[];
  groups: Group[];
  rowActions: RowActions;
}

function ColumnHeading({ caption, cssClass, sort }: Column) {
  return (
    <th className={cssClass} scope="col">
      {sort ? (
        <Link href={sort.href} title={sort.title} className={sort.cssClass ?? undefined}>
          {sort.iconUrl && <svg className="s18 icon-svg" aria-hidden="true"><use href={sort.iconUrl} /></svg>}
          <span className="icon-label">{caption}</span>
        </Link>
      ) : caption}
    </th>
  );
}

export default function IssueTable({ tableClass, columns, groups, rowActions }: Table) {
  const selection = useIssueSelection(groups.flatMap(group => group.rows.map(row => row.id)), rowActions);
  const columnCount = columns.length + 2;
  return (
    <div className="autoscroll">
      <table className={`list issues odd-even ${tableClass}`}>
        <thead>
          <tr>
            <th className="checkbox hide-when-print">
              <input type="checkbox" checked={selection.allSelected} onChange={selection.toggleAll}
                title={selection.allSelected ? rowActions.labels.unselectAll : rowActions.labels.selectAll}
                aria-label={selection.allSelected ? rowActions.labels.unselectAll : rowActions.labels.selectAll} />
            </th>
            {columns.map(column => <ColumnHeading key={column.name} {...column} />)}
            <th className="buttons hide-when-print" />
          </tr>
        </thead>
        <tbody>
          {groups.map(({ key, heading, rows }) => (
            <Fragment key={key}>
              {heading && (
                <tr className="group open">
                  <td colSpan={columnCount}>
                    <span className="name" dangerouslySetInnerHTML={{ __html: heading.name }} />{' '}
                    {heading.count !== null && <span className="badge badge-count count">{heading.count}</span>}{' '}
                    {heading.totals && <span className="totals" dangerouslySetInnerHTML={{ __html: heading.totals }} />}
                  </td>
                </tr>
              )}
              {rows.map(({ id, cssClass, level, cells, blocks }, index) => {
                const stripe = index % 2 === 0 ? 'odd' : 'even';
                const indent = level > 0 ? ` idnt idnt-${level}` : '';
                return (
                  <Fragment key={id}>
                    <tr id={`issue-${id}`}
                      className={`${stripe} ${cssClass}${indent}${selection.selected.has(id) ? ' context-menu-selection' : ''}`}
                      onClick={event => selection.select(id, event)} onContextMenu={event => selection.open(id, event)}>
                      <td className="checkbox hide-when-print" onClick={event => {
                        if (event.target === event.currentTarget) {
                          event.stopPropagation();
                          selection.toggle(id);
                        }
                      }}>
                        <input type="checkbox" name="ids[]" value={id} checked={selection.selected.has(id)}
                          aria-label={`#${id}`} onChange={() => selection.toggle(id)} />
                      </td>
                      {columns.map((column, position) => (
                        <td key={column.name} className={column.cssClass} dangerouslySetInnerHTML={{ __html: cells[position] }} />
                      ))}
                      <td className="buttons hide-when-print">
                        <button type="button" className="react-query-control icon-only icon-actions"
                          aria-label={rowActions.labels.actions} title={rowActions.labels.actions}
                          onClick={event => selection.open(id, event)}>
                          <Icon href={rowActions.icon} />
                        </button>
                      </td>
                    </tr>
                    {blocks.map(({ name, cssClass, caption, content }) => (
                      <tr key={name} className={stripe}>
                        <td colSpan={columnCount} className={`${cssClass} block_column`}>
                          {caption && <span>{caption}</span>}
                          <div dangerouslySetInnerHTML={{ __html: content }} />
                        </td>
                      </tr>
                    ))}
                  </Fragment>
                );
              })}
            </Fragment>
          ))}
        </tbody>
      </table>
      {selection.menu && <IssueRowMenu key={selection.menu.key} url={selection.menu.url} position={selection.menu.position}
        controls={rowActions} close={selection.close} />}
    </div>
  );
}
