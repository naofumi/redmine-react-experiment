import { Fragment, useEffect, useState, type MouseEvent, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { IssueDescription, Totals, type Group, type Total } from './issue-list-display'

type Direction = 'asc' | 'desc'
type Column = { key: string; label: string; order: Direction | null }
type Settings = {
  projectName: string
  capabilities: { wikiExists: boolean; readWiki: boolean }
  urls: Record<'rows' | 'queries' | 'overview' | 'wiki' | 'classic' | 'issueRoot', string>
  query: { id: number | null; columns: Column[]; sort: [string, Direction][]; showDescriptions: boolean; totals: Total[] }
  textFormat: string
  timeSpanFormat: string
  pageSize: number
  labels: Record<'issues' | 'queries' | 'wiki' | 'overview' | 'previous' | 'next' | 'empty' | 'loading', string>
}
type Issue = {
  id: number
  subject: string
  description: string | null
  custom_fields?: { id: number; value: string | string[] | null }[]
} & Record<string, unknown>
type Results = {
  issues: Issue[]
  offset: number
  limit: number
  total_count: number
  standaloneDisplay: { groups: Record<number, Group>; visibleReferences: number[] }
}
type Query = { id: number; name: string }
type QueryResults = { queries: Query[]; offset: number; limit: number; total_count: number }
type List = { settings: Settings; results: Results; queries: Query[] }

function urlWith(path: string, changes: Record<string, string | number | null>) {
  const url = new URL(path, location.origin)
  for (const [key, value] of Object.entries(changes)) {
    if (value === null) url.searchParams.delete(key)
    else url.searchParams.set(key, String(value))
  }
  return url.pathname + url.search
}

async function getJson<T>(url: string, signal: AbortSignal): Promise<T> {
  const response = await fetch(url, { signal, headers: { Accept: 'application/json' } })
  if (!response.ok || !response.headers.get('content-type')?.includes('application/json')) {
    throw new Error(String(response.status))
  }
  return response.json()
}

async function getQueries(url: string, signal: AbortSignal) {
  const queries: Query[] = []
  let offset = 0
  for (;;) {
    const page = await getJson<QueryResults>(urlWith(url, { offset, limit: 100 }), signal)
    queries.push(...page.queries)
    offset = page.offset + page.limit
    if (offset >= page.total_count || page.queries.length === 0) return queries
  }
}

function cellText(value: unknown): string {
  if (Array.isArray(value)) return value.map(cellText).join(', ')
  if (typeof value === 'boolean') return value ? 'Yes' : 'No'
  if (typeof value === 'string' || typeof value === 'number') return String(value)
  if (value && typeof value === 'object' && 'name' in value) return String(value.name)
  return ''
}

function issueCell(issue: Issue, column: string, issueRoot: string): ReactNode {
  if (column === 'id' || column === 'subject') {
    return <a href={issueRoot + '/' + issue.id}>{issue[column]}</a>
  }
  if (column === 'done_ratio' && typeof issue.done_ratio === 'number') {
    return <progress max={100} value={issue.done_ratio} aria-label={issue.done_ratio + '%'} />
  }
  if (column === 'parent' && issue.parent && typeof issue.parent === 'object' && 'id' in issue.parent) {
    return '#' + String(issue.parent.id)
  }
  const customField = column.startsWith('cf_') && issue.custom_fields?.find(field => 'cf_' + field.id === column)
  const value = customField ? customField.value : issue[column]
  return value === undefined ? '—' : cellText(value)
}

function IssueList({ settingsUrl }: { settingsUrl: string }) {
  const [url, setUrl] = useState(location.href)
  const [list, setList] = useState<List>()
  const [error, setError] = useState(false)
  const [loading, setLoading] = useState(true)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const onPopState = () => setUrl(location.href)
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    const parameters = new URL(url).searchParams
    const queryId = parameters.get('query_id')
    const sort = parameters.get('sort')
    const page = Math.max(1, Number.parseInt(parameters.get('page') ?? '1', 10) || 1)
    setLoading(true)
    setError(false)

    async function load() {
      const settings = await getJson<Settings>(urlWith(settingsUrl, {
        query_id: queryId, sort, per_page: parameters.get('per_page'),
      }), controller.signal)
      const [results, queries] = await Promise.all([
        getJson<Results>(urlWith(settings.urls.rows, {
          query_id: settings.query.id, sort, page, limit: settings.pageSize, include: 'attachments,relations',
        }), controller.signal),
        getQueries(settings.urls.queries, controller.signal),
      ])
      if (controller.signal.aborted) return
      setList({ settings, results, queries })
      setLoading(false)
    }

    load().catch(() => {
      if (controller.signal.aborted) return
      setError(true)
      setLoading(false)
    })
    return () => controller.abort()
  }, [attempt, settingsUrl, url])

  function visit(event: MouseEvent<HTMLAnchorElement>) {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    history.pushState(null, '', event.currentTarget.href)
    setUrl(location.href)
  }

  if (error) {
    return (
      <main className="standalone-list">
        <p role="alert">The issue list could not be loaded.</p>
        <button type="button" onClick={() => setAttempt(value => value + 1)}>Retry</button>
      </main>
    )
  }
  if (!list) return <main className="standalone-list"><p role="status">Loading issues…</p></main>

  const { settings, results, queries } = list
  const { labels, urls, query, timeSpanFormat, textFormat } = settings
  const { groups, visibleReferences } = results.standaloneDisplay
  const visible = new Set(visibleReferences)
  const selectedQuery = queries.find(item => item.id === query.id)
  const first = results.total_count === 0 ? 0 : results.offset + 1
  const pageCount = Math.max(1, Math.ceil(results.total_count / results.limit))
  const page = Math.floor(results.offset / results.limit) + 1
  const firstPage = Math.max(1, Math.min(page - 2, pageCount - 4))
  const pages = Array.from({ length: Math.min(5, pageCount) }, (_, index) => firstPage + index)
  const classicUrl = urlWith(urls.classic, {
    query_id: query.id, sort: new URL(url).searchParams.get('sort'), page, per_page: results.limit,
  })

  return (
    <div className="standalone-list">
      <header className="standalone-list-header">
        <p>{settings.projectName}</p>
        <nav aria-label={settings.projectName}>
          <a href={urls.overview}>{labels.overview}</a>
          <a href={urlWith(url, { query_id: null, sort: null, page: null })} aria-current="page" onClick={visit}>{labels.issues}</a>
          {settings.capabilities.wikiExists && settings.capabilities.readWiki && <a href={urls.wiki}>{labels.wiki}</a>}
        </nav>
        <a href={classicUrl}>Back to classic list</a>
      </header>
      <main aria-busy={loading}>
        <h1>{selectedQuery?.name ?? labels.issues}</h1>
        {queries.length > 0 && (
          <nav className="standalone-list-queries" aria-label={labels.queries}>
            {queries.map(item => (
              <a key={item.id} href={urlWith(url, { query_id: item.id, sort: null, page: null })}
                aria-current={item.id === query.id ? 'page' : undefined} onClick={visit}>{item.name}</a>
            ))}
          </nav>
        )}
        {loading && <p role="status">{labels.loading}</p>}
        {query.totals.length > 0 && (
          <p className="query-totals"><Totals totals={query.totals} timeSpanFormat={timeSpanFormat} /></p>
        )}
        {results.issues.length > 0 && (
          <div className="standalone-list-table">
            <table className="list issues">
              <thead>
                <tr>{query.columns.map(column => {
                  const [activeKey, activeOrder] = query.sort[0] ?? []
                  const active = activeKey === column.key
                  const direction = active ? (activeOrder === 'asc' ? 'desc' : 'asc') : column.order
                  const sort = [[column.key, direction], ...query.sort.filter(([key]) => key !== column.key)]
                    .slice(0, 3).map(pair => pair.join(':')).join(',')
                  return (
                    <th key={column.key} scope="col" className={column.key}
                      aria-sort={active ? (activeOrder === 'asc' ? 'ascending' : 'descending') : undefined}>
                      {column.order
                        ? <a href={urlWith(url, { sort, page: null })} onClick={visit}>{column.label}</a>
                        : column.label}
                    </th>
                  )
                })}</tr>
              </thead>
              <tbody>{results.issues.map(issue => {
                const group = groups[issue.id]
                return (
                  <Fragment key={issue.id}>
                    {group && (
                      <tr className="group">
                        <th scope="row" colSpan={query.columns.length}>
                          {group.label}{group.count !== null && <span className="count"> {group.count}</span>}
                          <Totals totals={group.totals} timeSpanFormat={timeSpanFormat} />
                        </th>
                      </tr>
                    )}
                    <tr id={'issue-' + issue.id} className="issue">
                      {query.columns.map(column => (
                        <td key={column.key} className={column.key}>{issueCell(issue, column.key, urls.issueRoot)}</td>
                      ))}
                    </tr>
                    {query.showDescriptions && issue.description?.trim() && (
                      <tr className="standalone-list-description">
                        <td colSpan={query.columns.length}>
                          <IssueDescription text={issue.description} textFormat={textFormat} issueRoot={urls.issueRoot} visible={visible} />
                        </td>
                      </tr>
                    )}
                  </Fragment>
                )
              })}</tbody>
            </table>
          </div>
        )}
        {!loading && results.issues.length === 0 && <p className="nodata">{labels.empty}</p>}
        {results.total_count > 0 && (
          <nav className="standalone-list-pages" aria-label="Pagination">
            {page > 1 && <a href={urlWith(url, { page: page - 1 })} onClick={visit}>{labels.previous}</a>}
            {pages.map(number => number === page
              ? <span key={number} aria-current="page">{number}</span>
              : <a key={number} href={urlWith(url, { page: number })} onClick={visit}>{number}</a>)}
            {page < pageCount && <a href={urlWith(url, { page: page + 1 })} onClick={visit}>{labels.next}</a>}
            <span className="items">({first}–{results.offset + results.issues.length}/{results.total_count})</span>
          </nav>
        )}
      </main>
    </div>
  )
}

const mount = document.getElementById('standalone-issue-list')
if (mount?.dataset.settingsUrl) createRoot(mount).render(<IssueList settingsUrl={mount.dataset.settingsUrl} />)
