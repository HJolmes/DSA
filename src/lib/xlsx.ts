import { unzipSync, strFromU8 } from 'fflate'

export type Cells = Map<string, string>
export type Workbook = Record<string, Cells>
/** Je Blatt: Zelle → Formeltext (leer bei geteilten Formeln). */
export type Formeln = Record<string, Map<string, string>>

export const spalte = (c: string) => [...c].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0)
export const key = (c: number, r: number) => `${c},${r}`
const parse = (s: string) => new DOMParser().parseFromString(s, 'application/xml')
const ln = (e: Element) => e.localName

/** Liest alle Zellwerte (Strings/Zahlen, gecachte Formelergebnisse) – ohne Styles, daher tolerant gegen defekte Formatierung. Fehlerwerte (#N/A …) gelten als leer. `formeln` sammelt auf Wunsch je Blatt die Zellen mit Formel, `namen` die benannten Bereiche. */
export function leseWorkbook(buf: ArrayBuffer | Uint8Array, formeln?: Formeln, namen?: Record<string, string>): Workbook {
  const files = unzipSync(buf instanceof Uint8Array ? buf : new Uint8Array(buf))
  const txt = (p: string) => (files[p] ? strFromU8(files[p]) : '')
  const sst: string[] = []
  const sstDoc = parse(txt('xl/sharedStrings.xml'))
  for (const si of Array.from(sstDoc.getElementsByTagName('si'))) {
    sst.push(Array.from(si.getElementsByTagName('t')).map(t => t.textContent ?? '').join(''))
  }
  const wbDoc = parse(txt('xl/workbook.xml'))
  if (namen) for (const n of Array.from(wbDoc.getElementsByTagName('definedName'))) namen[n.getAttribute('name') ?? ''] = n.textContent ?? ''
  const rels = parse(txt('xl/_rels/workbook.xml.rels'))
  const relMap: Record<string, string> = {}
  for (const r of Array.from(rels.getElementsByTagName('Relationship'))) relMap[r.getAttribute('Id')!] = r.getAttribute('Target')!
  const out: Workbook = {}
  for (const sh of Array.from(wbDoc.getElementsByTagName('sheet'))) {
    const name = sh.getAttribute('name')!
    const rid = Array.from(sh.attributes).find(a => a.localName === 'id')?.value
    let target = rid ? relMap[rid] : ''
    if (!target) continue
    target = target.startsWith('/') ? target.slice(1) : 'xl/' + target.replace(/^\.\//, '')
    const doc = parse(txt(target))
    const cells: Cells = new Map()
    for (const c of Array.from(doc.getElementsByTagName('c'))) {
      const m = /^([A-Z]+)(\d+)$/.exec(c.getAttribute('r') ?? '')
      if (!m) continue
      const t = c.getAttribute('t'), k = key(spalte(m[1]), Number(m[2]))
      const f = formeln && Array.from(c.children).find(e => ln(e) === 'f')
      if (f) (formeln[name] ??= new Map()).set(k, f.textContent ?? '')
      if (t === 'e') continue
      const v = Array.from(c.children).find(e => ln(e) === 'v')
      let val: string | undefined
      if (t === 'inlineStr') val = Array.from(c.getElementsByTagName('t')).map(x => x.textContent ?? '').join('')
      else if (v?.textContent != null) val = t === 's' ? sst[Number(v.textContent)] : v.textContent
      if (val !== undefined && val !== '') cells.set(k, val)
    }
    out[name] = cells
  }
  return out
}
