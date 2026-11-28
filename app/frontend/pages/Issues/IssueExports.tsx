import { Head } from '@inertiajs/react';
import { useRef, useState, type RefObject } from 'react';

interface CsvExport {
  action: string;
  fields: [name: string, value: string][];
  blocks: { label: string; name: string; selected: boolean }[];
  encodings: string[];
  separators: [label: string, value: string][];
  separator: string;
  warning: string | null;
  labels: Record<'title' | 'selected' | 'all' | 'checkAll' | 'uncheckAll' | 'encoding' | 'separator' | 'export' | 'cancel', string>;
}

export interface Exports {
  label: string;
  atomUrl: string;
  pdfUrl?: string;
  csv?: CsvExport;
  feeds: { title: string; href: string }[];
}

function CsvDialog({ csv, dialog }: { csv: CsvExport; dialog: RefObject<HTMLDialogElement | null> }) {
  const [blocks, setBlocks] = useState(() => csv.blocks.filter(block => block.selected).map(block => block.name));
  const { labels } = csv;
  const allBlocksChecked = blocks.length === csv.blocks.length;

  return (
    <dialog ref={dialog} id="csv-export-options" aria-labelledby="csv-export-title">
      <h3 id="csv-export-title" className="title">{labels.title}</h3>
      <form action={csv.action} method="get" id="csv-export-form" onSubmit={() => dialog.current?.close()}>
        {csv.fields.map(([name, value], index) => <input type="hidden" key={index} name={name} value={value} />)}
        <p>
          <label><input type="radio" name="c[]" value="" defaultChecked /> {labels.selected}</label><br />
          <label><input type="radio" name="c[]" value="all_inline" /> {labels.all}</label>
        </p>
        {csv.blocks.length > 0 && (
          <fieldset id="csv-export-block-columns">
            <legend>
              <button type="button" className="react-query-control"
                onClick={() => setBlocks(allBlocksChecked ? [] : csv.blocks.map(block => block.name))}>
                {allBlocksChecked ? labels.uncheckAll : labels.checkAll}
              </button>
            </legend>
            {csv.blocks.map(({ label, name }) => (
              <label key={name} className="inline">
                <input type="checkbox" name="c[]" value={name} checked={blocks.includes(name)}
                  onChange={event => {
                    const checked = event.target.checked;
                    setBlocks(current => checked ? [...current, name] : current.filter(block => block !== name));
                  }} /> {label}
              </label>
            ))}
          </fieldset>
        )}
        {csv.encodings.length > 1 && (
          <p><label>{labels.encoding}{' '}
            <select name="encoding" defaultValue="UTF-8">
              {csv.encodings.map(encoding => <option key={encoding}>{encoding}</option>)}
            </select>
          </label></p>
        )}
        <p><label>{labels.separator}{' '}
          <select name="field_separator" defaultValue={csv.separator}>
            {csv.separators.map(([label, value]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label></p>
        {csv.warning && <p className="warning">{csv.warning}</p>}
        <p className="buttons">
          <button type="submit">{labels.export}</button>{' '}
          <button type="button" onClick={() => dialog.current?.close()}>{labels.cancel}</button>
        </p>
      </form>
    </dialog>
  );
}

export default function IssueExports({ label, atomUrl, pdfUrl, csv, feeds }: Exports) {
  const dialog = useRef<HTMLDialogElement>(null);
  return (
    <>
      <Head>
        {feeds.map(({ href, title }) => (
          <link key={title} head-key={title} rel="alternate" type="application/atom+xml" href={href} title={title} />
        ))}
      </Head>
      <p className="other-formats hide-when-print">
        {label}
        {csv && (
          <span>
            <button type="button" className="csv react-query-control" onClick={() => dialog.current?.showModal()}>CSV</button>
          </span>
        )}
        {pdfUrl && <span><a href={pdfUrl} className="pdf" rel="nofollow">PDF</a></span>}
        <span><a href={atomUrl} className="atom" rel="nofollow">Atom</a></span>
      </p>
      {csv && <CsvDialog csv={csv} dialog={dialog} />}
    </>
  );
}
