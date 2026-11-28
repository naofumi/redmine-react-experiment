import { Link } from '@inertiajs/react';
import { Fragment, useState } from 'react';
import { Icon } from '../../layouts/ChromeControls';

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
  groupControls: { collapseAll: string; expandAll: string; openIcon: string; closedIcon: string };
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

export default function IssueTable({ tableClass, columns, groups, groupControls }: Table) {
  const [collapsed, setCollapsed] = useState<Set<number>>(() => new Set());

  function toggleGroup(key: number) {
    setCollapsed(current => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  function toggleAll(expand: boolean) {
    setCollapsed(new Set(expand ? [] : groups.filter(group => group.heading).map(group => group.key)));
  }

  return (
    <div className="autoscroll">
      <table className={`list issues odd-even ${tableClass}`}>
        <thead>
          <tr>{columns.map(column => <ColumnHeading key={column.name} {...column} />)}</tr>
        </thead>
        {groups.map(({ key, heading, rows }) => {
          const open = !collapsed.has(key);
          return (
            <tbody key={key} className={open ? undefined : 'issue-group-collapsed'}>
              {heading && (
                <tr className={open ? 'group open' : 'group'}>
                  <td colSpan={columns.length}>
                    <button type="button" className="expander icon react-query-control" aria-expanded={open}
                      aria-labelledby={`issue-group-${key}`} onClick={() => toggleGroup(key)}>
                      <Icon href={open ? groupControls.openIcon : groupControls.closedIcon} rtl={!open} />
                    </button>{' '}
                    <span id={`issue-group-${key}`} className="name" dangerouslySetInnerHTML={{ __html: heading.name }} />{' '}
                    {heading.count !== null && <span className="badge badge-count count">{heading.count}</span>}{' '}
                    {heading.totals && <span className="totals" dangerouslySetInnerHTML={{ __html: heading.totals }} />}
                    <button type="button" className="toggle-all react-query-control" onClick={() => toggleAll(!open)}>
                      {open ? groupControls.collapseAll : groupControls.expandAll}
                    </button>
                  </td>
                </tr>
              )}
              {rows.map(({ id, cssClass, level, cells, blocks }, index) => {
                const stripe = index % 2 === 0 ? 'odd' : 'even';
                const indent = level > 0 ? ` idnt idnt-${level}` : '';
                return (
                  <Fragment key={id}>
                    <tr id={`issue-${id}`} className={`${stripe} ${cssClass}${indent}`}>
                      {columns.map((column, position) => (
                        <td key={column.name} className={column.cssClass} dangerouslySetInnerHTML={{ __html: cells[position] }} />
                      ))}
                    </tr>
                    {blocks.map(({ name, cssClass, caption, content }) => (
                      <tr key={name} className={stripe}>
                        <td colSpan={columns.length} className={`${cssClass} block_column`}>
                          {caption && <span>{caption}</span>}
                          <div dangerouslySetInnerHTML={{ __html: content }} />
                        </td>
                      </tr>
                    ))}
                  </Fragment>
                );
              })}
            </tbody>
          );
        })}
      </table>
    </div>
  );
}
