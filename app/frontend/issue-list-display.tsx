export type Total = { label: string; value: number | string | null; hours: boolean }
export type Group = { label: string; count: number | null; totals: Total[] }

function hoursText(value: number, format: string) {
  const minutes = Math.round(Math.abs(value) * 60)
  const sign = value < 0 ? '-' : ''
  if (format === 'minutes') {
    return sign + Math.floor(minutes / 60) + ':' + String(minutes % 60).padStart(2, '0')
  }
  return new Intl.NumberFormat(document.documentElement.lang, {
    minimumFractionDigits: 2, maximumFractionDigits: 2,
  }).format(Number(sign + minutes) / 60)
}

export function Totals({ totals, timeSpanFormat }: { totals: Total[]; timeSpanFormat: string }) {
  return totals.map(total => (
    <span key={total.label} className="standalone-list-total">
      {total.label}: <strong>{total.hours && total.value !== null
        ? hoursText(Number(total.value), timeSpanFormat)
        : total.value}</strong>
    </span>
  ))
}

function references(text: string, visible: Set<number>, issueRoot: string) {
  return text.split(/(?<![\w#\\])(#[1-9]\d*)\b/g).map((part, index) => {
    const id = part.startsWith('#') && Number(part.slice(1))
    return id && visible.has(id) ? <a key={index} href={issueRoot + '/' + id}>{part}</a> : part
  })
}

export function IssueDescription({ text, textFormat, issueRoot, visible }: {
  text: string
  textFormat: string
  issueRoot: string
  visible: Set<number>
}) {
  const commonMark = textFormat === 'common_mark' || textFormat === 'markdown'
  return text.trim().split(/\r?\n\s*\r?\n/).map((paragraph, index) => (
    <p key={index}>{commonMark ? paragraph.split(/(`[^`\r\n]+`|\*\*[^*\r\n]+\*\*)/g).map((part, position) => {
      if (position % 2 === 0) return references(part, visible, issueRoot)
      if (part.startsWith('`')) return <code key={position}>{part.slice(1, -1)}</code>
      return <strong key={position}>{references(part.slice(2, -2), visible, issueRoot)}</strong>
    }) : references(paragraph, visible, issueRoot)}</p>
  ))
}
