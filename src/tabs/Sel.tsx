import { Children, isValidElement, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactElement, type ReactNode } from 'react'

interface Opt { value: string; label: string }
const text = (n: ReactNode): string => (n == null || typeof n === 'boolean' ? '' : Array.isArray(n) ? n.map(text).join('') : isValidElement(n) ? text((n.props as { children?: ReactNode }).children) : String(n))
export const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ß/g, 'ss')
/** `<option>`-Kinder (auch aus map/Fragmenten) in eine Liste umwandeln. */
function optionen(kinder: ReactNode): Opt[] {
  const l: Opt[] = []
  const lauf = (n: ReactNode) => Children.forEach(n, c => {
    if (!isValidElement(c)) return
    const e = c as ReactElement<{ value?: string | number; children?: ReactNode }>
    if (e.type === 'option') { const label = text(e.props.children); l.push({ value: String(e.props.value ?? label), label }) } else lauf(e.props.children)
  })
  lauf(kinder); return l
}

interface P { value: string | number; onChange: (e: { target: { value: string } }) => void; children?: ReactNode; title?: string; style?: CSSProperties; className?: string; disabled?: boolean }
/** Auswahlfeld mit Eingabe: tippen filtert die Liste (Teiltreffer, ohne Groß-/Kleinschreibung und Umlaut-Unterschiede). Ersetzt `<select>` bei gleicher Schreibweise der Kinder. */
export default function Sel({ value, onChange, children, title, style, className, disabled }: P) {
  const opts = useMemo(() => optionen(children), [children])
  const aktuell = opts.find(o => o.value === String(value))
  const leer = opts.find(o => o.value === '')
  const [offen, setOffen] = useState(false)
  const [q, setQ] = useState('')
  const [sel, setSel] = useState(0)
  const box = useRef<HTMLSpanElement>(null)
  const liste = useRef<HTMLUListElement>(null)
  const treffer = useMemo(() => { const n = norm(q.trim()); return opts.filter(o => o.value !== '' && (!n || norm(o.label).includes(n))) }, [opts, q])
  const feste = Math.min(30, Math.max(8, ...opts.map(o => o.label.length)) + 3)
  useEffect(() => { setSel(0) }, [q, offen])
  useEffect(() => { liste.current?.children[sel]?.scrollIntoView({ block: 'nearest' }) }, [sel])
  const waehle = (v: string) => { onChange({ target: { value: v } }); setOffen(false); setQ('') }
  const zeigt = offen ? q : (aktuell && aktuell.value !== '' ? aktuell.label : '')
  return (
    <span ref={box} className={'sel ' + (className ?? '')} style={{ position: 'relative', display: 'inline-block', ...style }} title={title}>
      <input value={zeigt} disabled={disabled} placeholder={leer?.label || 'wählen …'} role="combobox" aria-expanded={offen} autoComplete="off"
        style={{ width: `${feste}ch`, maxWidth: '100%', paddingRight: 22 }}
        onFocus={e => { setOffen(true); setQ(''); e.currentTarget.select() }}
        onBlur={() => setOffen(false)}
        onChange={e => { setQ(e.target.value); setOffen(true) }}
        onKeyDown={e => {
          if (e.key === 'ArrowDown') { e.preventDefault(); setOffen(true); setSel(i => Math.min(i + 1, treffer.length - 1)) }
          else if (e.key === 'ArrowUp') { e.preventDefault(); setSel(i => Math.max(i - 1, 0)) }
          else if (e.key === 'Enter') { e.preventDefault(); if (offen && treffer[sel]) { waehle(treffer[sel].value); e.currentTarget.blur() } }
          else if (e.key === 'Escape') { setOffen(false); setQ(''); e.currentTarget.blur() }
        }} />
      <span aria-hidden style={{ position: 'absolute', right: 6, top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none', fontSize: '.7em', color: 'var(--mut)' }}>▼</span>
      {offen && (
        <ul ref={liste} role="listbox" className="sel-liste">
          {leer && leer.label && String(value) !== '' && !q && <li className="mut" onMouseDown={e => { e.preventDefault(); waehle('') }}>{leer.label}</li>}
          {treffer.map((o, i) => <li key={o.value} role="option" aria-selected={o.value === String(value)} className={(i === sel ? 'akt ' : '') + (o.value === String(value) ? 'cur' : '')}
            onMouseDown={e => { e.preventDefault(); waehle(o.value) }} onMouseEnter={() => setSel(i)}>{o.label}</li>)}
          {!treffer.length && <li className="mut">Kein Treffer</li>}
        </ul>
      )}
    </span>
  )
}
