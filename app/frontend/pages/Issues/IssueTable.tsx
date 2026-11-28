import { Link } from '@inertiajs/react';
import { Fragment } from 'react';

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

export default function IssueTable({ tableClass, columns, groups }: Table) {
  return (
    <div className="autoscroll">
      <table className={`list issues odd-even ${tableClass}`}>
        <thead>
          <tr>{columns.map(column => <ColumnHeading key={column.name} {...column} />)}</tr>
        </thead>
        <tbody>
          {groups.map(({ key, heading, rows }) => (
            <Fragment key={key}>
              {heading && (
                <tr className="group open">
                  <td colSpan={columns.length}>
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
            </Fragment>
          ))}
        </tbody>
      </table>
    </div>
  );
}
