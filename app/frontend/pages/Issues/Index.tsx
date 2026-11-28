import ProjectLayout, { type ProjectChrome } from '../../layouts/ProjectLayout';
import { IssueToolbar, SavedQueries, type QueryGroup, type Toolbar } from './IssueListChrome';
import IssueListQueryForm, { type QueryForm } from './IssueListQueryForm';
import IssueExports, { type Exports } from './IssueExports';
import IssuePagination, { type Pagination } from './IssuePagination';
import IssueTable, { type Table } from './IssueTable';

interface Props {
  title: string;
  chrome: ProjectChrome;
  toolbar: Toolbar;
  sidebar: QueryGroup[];
  queryForm: QueryForm;
  description: string | null;
  exports: Exports | null;
  classicLabel: string;
  classicUrl: string;
  errors: string[];
  warnings: string[];
  noData: string | null;
  results: (Table & { pagination: Pagination; totals: string[] }) | null;
}

export default function IssuesIndex({
  title, chrome, toolbar, sidebar, queryForm, description, exports, classicLabel, classicUrl, errors, warnings, noData, results,
}: Props) {
  return (
    <ProjectLayout chrome={chrome} title={title} sidebar={sidebar.length > 0 &&
      <SavedQueries queries={sidebar} clearLabel={toolbar.clearLabel} clearIcon={toolbar.clearIcon} />}>
      <IssueToolbar toolbar={toolbar} classicLabel={classicLabel} classicUrl={classicUrl} />
      <h2>{title}</h2>
      {description && <p className="subtitle">{description}</p>}
      <IssueListQueryForm data={queryForm} />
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
      {exports && <IssueExports {...exports} />}
    </ProjectLayout>
  );
}
