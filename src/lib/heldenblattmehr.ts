import type { Abschnitt, Fernwaffe, Kenntnis, Liturgie, Schild, Waffe } from './types'
import { key, type Cells } from './xlsx'

/** Spaltenbuchstabe → Nummer (A = 1). */
export const sp = (s: string) => [...s].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0)
const z = (c: Cells, col: string, row: number) => (c.get(key(sp(col), row)) ?? '').replace(/\s+/g, ' ').trim()
const zahl = (v: string) => { const n = Math.trunc(parseFloat(v)); return Number.isFinite(n) ? n : 0 }
const LEER: Cells = new Map()

/** Fernkampfwaffen: Kampfwerte Z. 17–20. „Bogen (-3)“ → Talent und Abzug ab BE 3; AM = Kampftalent, AN/AO = Spezialisierungen. */
export function leseFernwaffen(kw: Cells): Fernwaffe[] {
  const l: Fernwaffe[] = []
  for (let r = 17; r <= 20; r++) {
    const name = z(kw, 'A', r); if (!name) continue
    const m = /^(.*?)\s*\((-?\d+)\)$/.exec(z(kw, 'D', r))
    const spez = ['AN', 'AO'].some(c => { const s = z(kw, c, r); return !!s && s !== '0' && name.includes(s) })
    l.push({
      name: z(kw, 'AQ', r) || name, talent: z(kw, 'AM', r) || (m ? m[1] : z(kw, 'D', r)), be: m ? `BE-${Math.abs(Number(m[2]))}` : '',
      tp: z(kw, 'S', r).replace(/\s*\*$/, ''), entfernungen: z(kw, 'H', r), tpEntfernung: z(kw, 'M', r).replace(/^\(|\)$/g, ''),
      laden: z(kw, 'U', r), geschosse: zahl(z(kw, 'W', r)), ...(spez ? { spez } : {}), ...(z(kw, 'S', r).endsWith('*') ? { wunden: true } : {}),
    })
  }
  return l
}

/** Hilfsmittel für den waffenlosen Kampf (Z. 25/26), als Waffe mit TP(A). AT/PA-Modifikator = Abstand zum reinen Talentwert (AQ/AR). */
export function leseWaffenlos(kw: Cells): Waffe[] {
  const l: Waffe[] = []
  for (const r of [25, 26]) {
    const name = z(kw, 'A', r); if (!name) continue
    const talent = z(kw, 'C', r), t = talent === 'Ringen' ? 25 : 26
    const d = (c: string, b: string) => z(kw, c, r) && z(kw, b, t) ? zahl(z(kw, c, r)) - zahl(z(kw, b, t)) : 0
    l.push({ name: `${name} (waffenlos)`, talent, tp: `${z(kw, 'N', r)} (A)`, dk: 'H', at: null, pa: null, wmAt: d('I', 'AQ'), wmPa: d('L', 'AR'), ini: zahl(z(kw, 'H', r)), bf: '', tpkk: z(kw, 'F', r) })
  }
  return l
}

export function leseSchilde(kw: Cells): Schild[] {
  return [33, 34].filter(r => z(kw, 'A', r)).map(r => ({ name: z(kw, 'A', r), typ: z(kw, 'D', r), wm: z(kw, 'F', r), ini: zahl(z(kw, 'H', r)), pa: z(kw, 'I', r), bf: z(kw, 'K', r), aktiv: z(kw, 'O', r).toUpperCase() === 'X' }))
}

/** Rüstung: alle angelegten Teile zusammen (Summe Z. 45, BE nach Gewöhnung Z. 46). */
export function leseRuestung(kw: Cells): { name: string; rs: number; be: number; gewoehnung: number } {
  const an = ruestungsteile(kw).filter(t => t.an)
  if (!an.length) return { name: '–', rs: 0, be: 0, gewoehnung: 0 }
  const summe = z(kw, 'A', 45) === 'Summe'
  const be = summe ? zahl(z(kw, 'D', 45)) : an.reduce((s, t) => s + t.be, 0), rs = summe ? zahl(z(kw, 'C', 45)) : an.reduce((s, t) => s + t.rs, 0)
  const eff = summe && z(kw, 'D', 46) ? zahl(z(kw, 'D', 46)) : z(kw, 'H', 38) ? zahl(z(kw, 'H', 38)) : be
  return { name: an.map(t => t.name).join(' + '), rs, be, gewoehnung: Math.max(0, be - eff) }
}
const ruestungsteile = (kw: Cells) => [38, 39, 40, 41, 42, 43, 44].filter(r => z(kw, 'A', r))
  .map(r => ({ name: z(kw, 'A', r), rs: zahl(z(kw, 'C', r)), be: zahl(z(kw, 'D', r)), an: z(kw, 'E', r).toUpperCase() === 'X' }))

/** Sonderfertigkeiten: im Blatt „SF“ mit X markiert (links Name A/Flag AE, rechts Name M/Flag AS, voller Text AT), dazu Spezialisierungen sowie erlernte Merkmale und Repräsentationen aus „ZauberAll“. (Die Auswahlfelder im Blatt „Zauber“ sind auch ohne Kauf vorbelegt.) */
export function leseSf(sf: Cells, tal: Cells, za: Cells): string[] {
  const l: string[] = []
  const zu = (s: string) => { const t = s.replace(/[,:\s]+$/, ''); if (t && !l.includes(t)) l.push(t) }
  for (let r = 13; r <= 200; r++) {
    const a = z(sf, 'A', r), e = z(sf, 'E', r), m = z(sf, 'M', r)
    if (a && z(sf, 'AE', r).toUpperCase() === 'X') zu(e && !/^(x|v|[\d.,-]+)$/i.test(e) ? `${a} (${e})` : a)
    if (m && z(sf, 'AS', r).toUpperCase() === 'X') zu(z(sf, 'AT', r) || m)
  }
  for (let r = 14; r <= 165; r++) for (const c of ['R', 'S', 'T']) {
    const n = z(tal, 'A', r), s = z(tal, c, r)
    if (n && s && s !== '0' && !/^(Spez|WFN)/.test(s)) zu(r <= 40 ? `Waffenspezialisierung ${n} (${s})` : `Talentspezialisierung ${n} (${s})`)
  }
  for (let r = 90; r <= 125; r++) {
    const art = /^Repräsentation/.test(z(za, 'V', r)) ? 'Repräsentation' : /^Merkmale/.test(z(za, 'V', r)) ? 'Merkmalskenntnis' : ''
    if (art) (z(za, 'Y', r) || z(za, 'Z', r)).split(',').map(x => x.trim()).filter(x => /^\p{L}/u.test(x)).forEach(x => zu(`${art} ${x}`))
  }
  return l
}

export function leseKenntnisse(lit: Cells, zau: Cells): Kenntnis[] {
  const l: Kenntnis[] = []
  for (const r of [228, 230]) {
    const taw = zahl(z(zau, 'M', r)), tr = z(zau, 'F', r)
    if (/Ritualkenntnis/.test(z(zau, 'A', r)) && taw > 0) l.push({ name: z(zau, 'A', r) + (tr ? ` (${tr})` : ''), art: 'ritual', taw, skt: 'E' })
  }
  const g = z(lit, 'D', 11), t = z(lit, 'C', 11)
  if (/Liturgiekenntnis/.test(z(lit, 'B', 11)) && t && (g || zahl(t) > 0)) l.push({ name: 'Liturgiekenntnis' + (g ? ` (${g})` : ''), art: 'liturgie', taw: zahl(t), skt: 'F' })
  return l
}

/** Von Hand überschriebene Zellen als [Name, Zeile]: Spalte B der Blätter „Talente“ (Startwert) und „SF“ (gegeben) enthält sonst Formeln. Solche Werte zählt der Bogen nicht als bezahlt. */
export function ueberschrieben(c: Cells, f: { has(k: string): boolean } | undefined, bis: number): [string, number][] {
  const l: [string, number][] = []
  let mit = 0
  for (let r = 14; r <= bis; r++) {
    const k = key(2, r), n = z(c, 'A', r)
    if (f?.has(k)) mit++
    else if (n && /^(x|-?\d+)$/i.test(z(c, 'B', r)) && z(c, 'B', r) !== '0') l.push([n, r])
  }
  return mit > l.length ? l : [] // ohne Formeln (z. B. als Werte gespeichert) keine Aussage möglich
}

/** Liturgien bzw. Schamanenrituale (H Name, I Grad … N Seite). Zwischentitel („Grad I“, Spaltenköpfe) werden übersprungen. */
export function leseLiturgien(...blaetter: (Cells | undefined)[]): Liturgie[] {
  const l: Liturgie[] = []
  for (const c of blaetter) if (c) for (let r = 4; r <= 160; r++) {
    const name = z(c, 'H', r)
    if (!name || /^Grad\b/.test(name) || z(c, 'I', r) === 'Grad' || (!z(c, 'I', r) && !z(c, 'N', r)) || l.some(x => x.name === name)) continue
    l.push({ name, grad: z(c, 'I', r), ziel: z(c, 'J', r), dauer: z(c, 'K', r), wirkung: z(c, 'L', r), reichweite: z(c, 'M', r), seite: z(c, 'N', r) })
  }
  return l
}

/** Stab-, Kessel- und andere Objektrituale: Blatt „Zauber“, zwischen „Objektrituale“ (Z. 191) und „Ritualkenntnis“ (Z. 228). */
export function leseRituale(zau: Cells, ...druck: (Cells | undefined)[]): string[] {
  if (!/^Objektrituale/.test(z(zau, 'A', 191))) return []
  // Dauer und Kosten stehen auf den Druckblättern „Zauber1“/„Zauber2“ unter „Ritualname“
  const mehr = new Map<string, string>()
  for (const c of druck) if (c) for (let r = 60; r <= 100; r++) {
    if (z(c, 'B', r) !== 'Ritualname') continue
    for (let i = r + 1; i <= r + 12; i++) for (const [n, d, k] of [['B', 'I', 'L'], ['O', 'AB', 'AD']])
      if (z(c, n, i)) mehr.set(z(c, n, i), [z(c, d, i), z(c, k, i) && `Kosten ${z(c, k, i)}`].filter(Boolean).join(' · '))
  }
  return liste(zau, 'A', 192, 226).map(n => mehr.get(n) ? `${n}: ${mehr.get(n)}` : n)
}
const liste = (c: Cells, col: string, von: number, bis: number) => {
  const l: string[] = []
  for (let r = von; r <= bis; r++) { const t = z(c, col, r); if (t && !l.includes(t)) l.push(t) }
  return l
}
/** Alle nicht leeren Zellen einer Zeile. */
const reihe = (c: Cells, r: number, von: string, bis: string) => {
  const l: string[] = []
  for (let i = sp(von); i <= sp(bis); i++) { const t = (c.get(key(i, r)) ?? '').replace(/\s+/g, ' ').trim(); if (t) l.push(t) }
  return l
}
const reihen = (c: Cells, r1: number, r2: number, von: string, bis: string) => {
  const l: string[] = []
  for (let r = r1; r <= r2; r++) { const t = reihe(c, r, von, bis); if (t.length) l.push(t.join(' · ')) }
  return l
}

/** Gegenstände aus „Ausrüstung“ mit Gewicht und Trageort. */
export function leseAusruestung(au: Cells): string[] {
  const l: string[] = []
  const zu = (n: string, g: string, o: string) => { const d = [g && `Gewicht ${g}`, o].filter(Boolean).join(' · '); if (n) l.push(n.replace(/,\s*/g, ' / ') + (d ? ` (${d.replace(/,(?=\d)/g, '.').replace(/,/g, ' /')})` : '')) }
  for (let r = 10; r <= 25; r++) zu(z(au, 'A', r), z(au, 'F', r), z(au, 'H', r))
  for (let r = 10; r <= 15; r++) zu(z(au, 'L', r), z(au, 'T', r), z(au, 'V', r))
  return l
}

/** Alles Übrige, was auf dem Bogen steht. Nur gefüllte Abschnitte kommen zurück. */
export function leseWeiteres(wb: Record<string, Cells>): Abschnitt[] {
  const b = (n: string) => wb[n] ?? LEER
  const hb = b('Heldenbogen'), tv = b('Talentwerte'), kw = b('Kampfwerte'), au = b('Ausrüstung'), zau = b('Zauber'), lit = b('Liturgien')
  const pa = b('Personen_Abenteuer'), hi = b('Hintergrund'), un = b('Untote'), el = b('Elementarwesen'), pk = b('Pakt')
  const l: Abschnitt[] = []
  const zu = (titel: string, zeilen: string[]) => { if (zeilen.length) l.push({ titel, zeilen }) }

  zu('Gaben', [6, 7, 8, 9].filter(r => z(tv, 'B', r)).map(r => `${z(tv, 'B', r)}: ${z(tv, 'H', r)}`))
  zu('Dämonenmal', hb.size ? [z(hb, 'A', 17)].filter(Boolean) : [])
  const teile = ruestungsteile(kw)
  if (teile.length > 1) zu('Rüstungsteile', teile.map(t => `${t.name}: RS ${t.rs}, BE ${t.be}${t.an ? '' : ' (nicht angelegt)'}`))
  zu('Kleidung', reihen(au, 3, 8, 'A', 'K'))
  zu('Proviant', [3, 4, 5, 6, 7, 8].filter(r => z(au, 'M', r)).map(r => { const x = reihe(au, r, 'N', 'X'); return z(au, 'M', r) + (x.length ? ` (Rationen: ${x.join(' ')})` : '') }))
  zu('Bücher', reihen(au, 17, 25, 'L', 'X'))
  zu('Tränke & Gifte', reihen(au, 27, 34, 'A', 'K'))
  zu('Kräuter & Salben', reihen(au, 27, 34, 'M', 'X'))
  zu('Sonstiges Vermögen', reihen(au, 40, 49, 'A', 'K'))
  zu('Sonstiger Besitz', reihen(au, 36, 49, 'M', 'X'))
  zu('Freunde & Bekannte', reihen(pa, 3, 13, 'A', 'L'))
  zu('Feinde', reihen(pa, 15, 23, 'A', 'L'))
  zu('Bekannte Orte', [...reihen(pa, 25, 34, 'A', 'D'), ...reihen(pa, 25, 34, 'E', 'L')])
  zu('Abenteuer', Array.from({ length: 85 }, (_, i) => 36 + i).map(r => reihe(pa, r, 'A', 'L')).filter(x => x.some(t => !/^A\d+$/.test(t))).map(x => x.join(' · ')))
  // Hintergrund: Frage in den geraden Zeilen, Antwort darunter
  const antworten: string[] = []
  for (let r = 2; r <= 60; r += 2) { const a = reihe(hi, r + 1, 'A', 'L').join(' '); if (a) antworten.push(`${z(hi, 'B', r)} ${a}`.trim()) }
  zu('Hintergrund', antworten)
  zu('Manuelle Modifikationen (in den Werten schon enthalten)', Array.from({ length: 21 }, (_, i) => 29 + i)
    .filter(r => zahl(z(hb, 'T', r)) !== 0 || (z(hb, 'U', r) && !/:$/.test(z(hb, 'U', r)))).map(r => [z(hb, 'U', r), z(hb, 'T', r)].filter(Boolean).join(' ')))
  if (/^Arkanoglyphen/.test(z(zau, 'A', 234))) zu('Arkanoglyphen & Bannkreise', liste(zau, 'A', 235, 262))
  if (/Runen/.test(z(zau, 'A', 263))) zu('Runen', liste(zau, 'A', 264, 282))
  const trad = z(lit, 'D', 17)
  if (trad) zu('Schamanische Ritualkenntnis', [[trad, z(lit, 'D', 18)].filter(Boolean).join(' · '), ...[20, 21, 22, 23].filter(r => z(lit, 'C', r)).map(r => `${z(lit, 'B', r)}: ${z(lit, 'C', r)}`)])
  // Untote: Blöcke zu 7 Zeilen (Name, Spaltenköpfe, Werte, Eigenschaften, Kampf, Erschaffung)
  const diener: string[] = []
  for (let r = 7; r <= 60; r++) {
    if (z(un, 'B', r) !== 'Untoter' || !z(un, 'E', r)) continue
    const werte = reiheSpalten(un, r + 1, 'B', 'V').filter(c => z(un, c, r + 2)).map(c => `${z(un, c, r + 1)} ${z(un, c, r + 2)}`)
    diener.push(`${reihe(un, r, 'E', 'V').join(' · ')}: ${werte.join(', ')}`)
    for (const i of [3, 4, 5]) if (z(un, 'E', r + i)) diener.push(`${z(un, 'B', r + i)}: ${z(un, 'E', r + i)}`)
  }
  zu('Untote Diener', diener)
  zu('Elementare Diener', reihen(el, 6, 14, 'B', 'X'))
  if (['C', 'D'].some(c => z(pk, c, 3) || z(pk, c, 4)) || z(pk, 'B', 5) || z(pk, 'B', 8)) zu('Pakt', reihen(pk, 3, 80, 'B', 'N'))
  if (z(tv, 'A', 118).startsWith('Tragkraft')) zu('Tragkraft & Bewegung (Stand beim Laden)', reihen(tv, 118, 124, 'A', 'P').map(t => t.replace(/ · /g, ' ').replace(/^(Tragkraft: Held: .*?) Getragen:$/, '$1').replace('Held: ', '')))
  return l
}
const reiheSpalten = (c: Cells, r: number, von: string, bis: string) => {
  const l: string[] = []
  for (let i = sp(von); i <= sp(bis); i++) { const s = (i > 26 ? String.fromCharCode(64 + Math.floor((i - 1) / 26)) : '') + String.fromCharCode(65 + (i - 1) % 26); if (z(c, s, r)) l.push(s) }
  return l
}
