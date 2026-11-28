import { useEffect, useState } from 'react';
import { Icon } from '../../layouts/ChromeControls';

export type Choice = [label: string, value: string];

type RawChoice = string | number | [label: string, value: string | number, group?: string];

interface Definition {
  name: string;
  type: string;
  remote?: boolean;
  values?: RawChoice[] | null;
  valueLabel: string;
  secondValueLabel: string;
}

interface SavedFilter {
  field: string;
  operator: string;
  values: string[];
}

interface DraftFilter extends SavedFilter {
  enabled: boolean;
  multiple: boolean;
}

export interface Filters {
  options: Choice[];
  groups: [label: string, options: Choice[]][];
  definitions: Record<string, Definition>;
  active: SavedFilter[];
  operators: Record<string, string[]>;
  operatorLabels: Record<string, string>;
  source: string;
  labels: Record<'add' | 'multiple' | 'days' | 'loading' | 'error' | 'retry', string>;
}

type RemoteChoices = { status: 'loading' | 'failed' } | { status: 'ready'; values: RawChoice[] };
type ValueKind = 'none' | 'choice' | 'project' | 'text' | 'number' | 'numberRange' | 'date' | 'dateRange' | 'days';

const valueless = new Set(['!*', '*', 'nd', 't', 'ld', 'nw', 'w', 'lw', 'l2w', 'nm', 'm', 'lm', 'y', 'o', 'c', '*o', '!o']);
const projectOperators = new Set(['=p', '=!p', '!p']);

function valueKind(type: string, operator: string): ValueKind {
  if (valueless.has(operator)) return 'none';
  if (type.startsWith('list')) return 'choice';
  if (type === 'relation') return projectOperators.has(operator) ? 'project' : 'text';
  if (type === 'date' || type === 'date_past') {
    if (operator === '><') return 'dateRange';
    return /t[+-]$/.test(operator) ? 'days' : 'date';
  }
  if (['integer', 'float', 'hour', 'tree'].includes(type)) {
    return operator === '><' ? 'numberRange' : 'number';
  }
  return 'text';
}

function sameValueInput(previous: ValueKind, next: ValueKind) {
  const firstInput = (kind: ValueKind) => kind === 'dateRange' ? 'date' : kind === 'numberRange' ? 'number' : kind;
  return firstInput(previous) === firstInput(next);
}

function choiceOptions(values: RawChoice[]) {
  const options: Choice[] = [];
  const groups = new Map<string, Choice[]>();
  for (const value of values) {
    if (!Array.isArray(value)) {
      options.push([String(value), String(value)]);
      continue;
    }
    const [label, key, group] = value;
    const option: Choice = [label, String(key)];
    if (group === undefined) {
      options.push(option);
    } else {
      if (!groups.has(group)) groups.set(group, []);
      groups.get(group)?.push(option);
    }
  }
  return { options, groups };
}

function FilterValues({ filter, definition, values, labels, icons, update }: {
  filter: DraftFilter;
  definition: Definition;
  values: RawChoice[];
  labels: Filters['labels'];
  icons: Record<string, string>;
  update: (changes: Partial<DraftFilter>) => void;
}) {
  const kind = valueKind(definition.type, filter.operator);
  const fieldId = filter.field.replaceAll('.', '_');
  const name = `v[${filter.field}][]`;
  if (kind === 'none') return null;

  if (kind === 'choice' || kind === 'project') {
    const { options, groups } = choiceOptions(values);
    const multiple = kind === 'choice' && filter.multiple;
    const firstValue = options[0]?.[1] ?? groups.values().next().value?.[0]?.[1] ?? '';
    const chosen = filter.values[0] ?? firstValue;
    const renderOptions = (entries: Choice[]) => entries.map(([label, key]) => <option key={key} value={key}>{label}</option>);

    return (
      <>
        <select id={`values_${fieldId}_1`} name={name} aria-label={definition.valueLabel} className="value"
          multiple={multiple} size={multiple ? (values.length > 10 ? 10 : 4) : undefined}
          value={multiple ? filter.values : chosen}
          onChange={event => update({ values: Array.from(event.currentTarget.selectedOptions, option => option.value) })}>
          {renderOptions(options)}
          {Array.from(groups, ([group, entries]) => <optgroup label={group} key={group}>{renderOptions(entries)}</optgroup>)}
        </select>
        {kind === 'choice' && (
          <button type="button" className="toggle-multiselect react-query-control" aria-label={labels.multiple} title={labels.multiple}
            aria-pressed={multiple} onClick={() => update({ multiple: !multiple, values: chosen ? [chosen] : [] })}>
            <Icon href={icons[multiple ? 'toggle-minus' : 'toggle-plus']} />
          </button>
        )}
      </>
    );
  }

  const date = kind === 'date' || kind === 'dateRange';
  const range = kind === 'dateRange' || kind === 'numberRange';
  const indexed = date || kind === 'number' || kind === 'numberRange';
  const updateValue = (index: number, value: string) => {
    const next = [...filter.values];
    next[index] = value;
    update({ values: next });
  };

  return (
    <>
      <input type={date ? 'date' : 'text'} id={`values_${fieldId}${indexed ? '_1' : ''}`}
        className="value" name={name} aria-label={definition.valueLabel}
        size={kind === 'days' ? 3 : kind === 'text' ? 30 : 14}
        value={filter.values[0] ?? ''} onChange={event => updateValue(0, event.target.value)} />
      {range && (
        <input type={date ? 'date' : 'text'} id={`values_${fieldId}_2`}
          className="value" name={name} aria-label={definition.secondValueLabel} size={14}
          value={filter.values[1] ?? ''} onChange={event => updateValue(1, event.target.value)} />
      )}
      {kind === 'days' && <span> {labels.days}</span>}
    </>
  );
}

export default function IssueListFilters({ data, icons, onBlockedChange }: {
  data: Filters;
  icons: Record<string, string>;
  onBlockedChange: (blocked: boolean) => void;
}) {
  const [filters, setFilters] = useState<DraftFilter[]>(() => data.active.map(filter => {
    const operators = data.operators[data.definitions[filter.field].type];
    return {
      ...filter,
      operator: operators.includes(filter.operator) ? filter.operator : operators[0],
      values: filter.values.map(String),
      enabled: true,
      multiple: filter.values.length > 1,
    };
  }));
  const [remote, setRemote] = useState<Record<string, RemoteChoices>>({});

  function isBlocked(filter: DraftFilter) {
    const definition = data.definitions[filter.field];
    const kind = valueKind(definition.type, filter.operator);
    return filter.enabled && definition.remote === true && definition.values == null &&
      (kind === 'choice' || kind === 'project') && remote[filter.field]?.status !== 'ready';
  }

  const blocked = filters.some(isBlocked);
  useEffect(() => onBlockedChange(blocked), [blocked, onBlockedChange]);

  async function loadChoices(field: string) {
    setRemote(previous => ({ ...previous, [field]: { status: 'loading' } }));
    const url = new URL(data.source, window.location.origin);
    url.searchParams.set('name', field);
    try {
      const response = await fetch(url, { headers: { Accept: 'application/json' } });
      if (!response.ok) throw new Error(String(response.status));
      const values: RawChoice[] = await response.json();
      setRemote(previous => ({ ...previous, [field]: { status: 'ready', values } }));
    } catch {
      setRemote(previous => ({ ...previous, [field]: { status: 'failed' } }));
    }
  }

  function update(field: string, changes: Partial<DraftFilter>) {
    setFilters(previous => previous.map(filter => filter.field === field ? { ...filter, ...changes } : filter));
  }

  function addFilter(field: string) {
    const definition = data.definitions[field];
    if (!definition || filters.some(filter => filter.field === field)) return;
    const operator = data.operators[definition.type][0];
    setFilters(previous => [...previous, { field, operator, values: [], enabled: true, multiple: false }]);
    if (definition.remote && definition.values == null) void loadChoices(field);
  }

  const renderOptions = (options: Choice[]) => options.map(([label, field]) => (
    <option key={field} value={field} disabled={filters.some(filter => filter.field === field)}>{label}</option>
  ));

  return (
    <>
      <div id="filters-table">
        {filters.map(filter => {
          const { field, operator, enabled } = filter;
          const definition = data.definitions[field];
          const fieldId = field.replaceAll('.', '_');
          const choices = remote[field];
          const blocked = isBlocked(filter);

          return (
            <div key={field} id={`tr_${fieldId}`} className="filter">
              <div className="field">
                <input id={`cb_${fieldId}`} type="checkbox" name="f[]" value={field} checked={enabled}
                  onChange={event => update(field, { enabled: event.target.checked, values: [] })} />
                <label htmlFor={`cb_${fieldId}`}>{definition.name}</label>
              </div>
              {enabled && (
                <>
                  <div className="operator">
                    <select id={`operators_${fieldId}`} name={`op[${field}]`} aria-label={definition.name}
                      value={operator} onChange={event => {
                        const next = event.target.value;
                        const previousKind = valueKind(definition.type, operator);
                        const nextKind = valueKind(definition.type, next);
                        const leavesRange = previousKind !== nextKind && (previousKind === 'dateRange' || previousKind === 'numberRange');
                        const values = sameValueInput(previousKind, nextKind)
                          ? (leavesRange ? filter.values.slice(0, 1) : filter.values)
                          : [];
                        update(field, { operator: next, values });
                      }}>
                      {data.operators[definition.type].map(option => (
                        <option key={option} value={option}>{data.operatorLabels[option]}</option>
                      ))}
                    </select>
                  </div>
                  <div className="values">
                    {blocked && (choices?.status === 'failed'
                      ? <span role="alert">{data.labels.error} <button type="button" onClick={() => void loadChoices(field)}>{data.labels.retry}</button></span>
                      : <span role="status">{data.labels.loading}</span>)}
                    {!blocked && (
                      <FilterValues filter={filter} definition={definition} labels={data.labels} icons={icons}
                        values={choices?.status === 'ready' ? choices.values : definition.values ?? []}
                        update={changes => update(field, changes)} />
                    )}
                  </div>
                </>
              )}
            </div>
          );
        })}
      </div>
      <div className="add-filter">
        <label htmlFor="add_filter_select">{data.labels.add}</label>{' '}
        <select id="add_filter_select" value="" onChange={event => addFilter(event.target.value)}>
          <option value="" />
          {renderOptions(data.options)}
          {data.groups.map(([label, options]) => <optgroup key={label} label={label}>{renderOptions(options)}</optgroup>)}
        </select>
      </div>
      <input type="hidden" name="f[]" value="" />
    </>
  );
}
