import { useState } from 'react';
import { Icon } from '../../layouts/ChromeControls';
import type { Choice } from './IssueListFilters';

interface CheckOption {
  label: string;
  name: string;
  selected: boolean;
}

type Move = 'top' | 'up' | 'down' | 'bottom';

export interface Options {
  available: Choice[];
  selected: Choice[];
  groupBy: string;
  groupable: Choice[];
  blocks: CheckOption[];
  totals: CheckOption[];
  labels: Record<'columns' | 'available' | 'selected' | 'group' | 'show' | 'totals' | 'add' | 'remove' | Move, string>;
}

function reorder(columns: Choice[], selected: string[], move: Move) {
  const chosen = ([, key]: Choice) => selected.includes(key);
  if (move === 'top') return [...columns.filter(chosen), ...columns.filter(column => !chosen(column))];
  if (move === 'bottom') return [...columns.filter(column => !chosen(column)), ...columns.filter(chosen)];

  const reordered = [...columns];
  const step = move === 'up' ? 1 : -1;
  for (let index = move === 'up' ? 1 : reordered.length - 2; index >= 0 && index < reordered.length; index += step) {
    const neighbor = index - step;
    if (chosen(reordered[index]) && !chosen(reordered[neighbor])) {
      [reordered[index], reordered[neighbor]] = [reordered[neighbor], reordered[index]];
    }
  }
  return reordered;
}

function ColumnList({ id, label, choices, highlight, onHighlight, onTransfer }: {
  id: string;
  label: string;
  choices: Choice[];
  highlight: string[];
  onHighlight: (keys: string[]) => void;
  onTransfer: () => void;
}) {
  return (
    <div className="query-columns">
      <label htmlFor={id}>{label}</label>
      <select id={id} multiple size={10} value={highlight}
        onChange={event => onHighlight(Array.from(event.currentTarget.selectedOptions, option => option.value))}
        onDoubleClick={onTransfer}>
        {choices.map(([label, key]) => <option key={key} value={key}>{label}</option>)}
      </select>
    </div>
  );
}

function CheckOptions({ label, options, name }: { label: string; options: CheckOption[]; name: string }) {
  if (options.length === 0) return null;

  return (
    <div>
      <div className="field">{label}</div>
      <div>
        {options.map(option => (
          <label key={option.name} className="inline">
            <input type="checkbox" name={name} value={option.name} defaultChecked={option.selected} />{' '}
            {option.label}
          </label>
        ))}
      </div>
    </div>
  );
}

const directions: [Move, string][] = [['top', '⇈'], ['up', '↑'], ['down', '↓'], ['bottom', '⇊']];

export default function IssueListOptions({ data, icons }: { data: Options; icons: Record<string, string> }) {
  const [columns, setColumns] = useState({ available: data.available, selected: data.selected });
  const [availableHighlight, setAvailableHighlight] = useState<string[]>([]);
  const [selectedHighlight, setSelectedHighlight] = useState<string[]>([]);
  const { labels } = data;

  function transfer(source: 'available' | 'selected') {
    const destination = source === 'available' ? 'selected' : 'available';
    const highlight = source === 'available' ? availableHighlight : selectedHighlight;
    const chosen = ([, key]: Choice) => highlight.includes(key);
    setColumns(previous => ({
      ...previous,
      [source]: previous[source].filter(column => !chosen(column)),
      [destination]: [...previous[destination], ...previous[source].filter(chosen)],
    }));
    if (source === 'available') setAvailableHighlight([]);
    else setSelectedHighlight([]);
  }

  return (
    <div id="list-definition">
      <div>
        <div className="field">{labels.columns}</div>
        <ColumnList id="available_c" label={labels.available} choices={columns.available} highlight={availableHighlight}
          onHighlight={setAvailableHighlight} onTransfer={() => transfer('available')} />
        <div className="buttons">
          <button type="button" className="move-right" aria-label={labels.add} title={labels.add}
            onClick={() => transfer('available')} disabled={availableHighlight.length === 0}>
            <Icon href={icons['arrow-narrow-right']} rtl />
          </button>
          <button type="button" className="move-left" aria-label={labels.remove} title={labels.remove}
            onClick={() => transfer('selected')} disabled={selectedHighlight.length === 0}>
            <Icon href={icons['arrow-narrow-left']} rtl />
          </button>
        </div>
        <ColumnList id="selected_c" label={labels.selected} choices={columns.selected} highlight={selectedHighlight}
          onHighlight={setSelectedHighlight} onTransfer={() => transfer('selected')} />
        <div className="buttons">
          {directions.map(([move, glyph]) => (
            <button key={move} type="button" aria-label={labels[move]} title={labels[move]}
              disabled={selectedHighlight.length === 0} onClick={() => setColumns(previous => ({
                ...previous, selected: reorder(previous.selected, selectedHighlight, move),
              }))}>{glyph}</button>
          ))}
        </div>
      </div>
      {data.groupable.length > 0 && (
        <div>
          <div className="field"><label htmlFor="group_by">{labels.group}</label></div>
          <select id="group_by" name="group_by" defaultValue={data.groupBy}>
            <option value="" />
            {data.groupable.map(([label, key]) => <option key={key} value={key}>{label}</option>)}
          </select>
        </div>
      )}
      {columns.selected.map(([, key]) => <input key={key} type="hidden" name="c[]" value={key} />)}
      <CheckOptions label={labels.show} options={data.blocks} name="c[]" />
      <CheckOptions label={labels.totals} options={data.totals} name="t[]" />
      <input type="hidden" name="c[]" value="" />
      <input type="hidden" name="t[]" value="" />
    </div>
  );
}
