import { Head } from '@inertiajs/react';
import IssuePagination, { type Pagination } from './IssuePagination';
import IssueTable, { type Table } from './IssueTable';

interface Props {
  title: string;
  projectName: string;
  description: string | null;
  message: string;
  classicLabel: string;
  classicUrl: string;
  errors: string[];
  warnings: string[];
  noData: string | null;
  results: (Table & { pagination: Pagination; totals: string[] }) | null;
}

export default function IssuesIndex({
  title, projectName, description, message, classicLabel, classicUrl, errors, warnings, noData, results,
}: Props) {
  return (
    <main id="content">
      <Head title={`${title} - ${projectName}`} />
      <div className="contextual"><a href={classicUrl}>{classicLabel}</a></div>
      <h2>{title}</h2>
      {description && <p className="subtitle">{description}</p>}
      <p>{message}</p>
      {warnings.map((warning, index) => <p key={index} className="warning">{warning}</p>)}
      {errors.length > 0 && (
        <div id="errorExplanation" role="alert">
          <ul>{errors.map((error, index) => <li key={index}>{error}</li>)}</ul>
        </div>
      )}
      {noData && <p className="nodata">{noData}</p>}
      {results && (
        <>
          {results.totals.length > 0 && (
            <p className="query-totals" dangerouslySetInnerHTML={{ __html: results.totals.join(' ') }} />
          )}
          <IssueTable tableClass={results.tableClass} columns={results.columns} groups={results.groups} />
          <IssuePagination {...results.pagination} />
        </>
      )}
    </main>
  );
}
