import type { Spielstand } from './types'
import type { Regeldaten } from './regeln'
import { gleicherZauber } from './regeln'
import { erwartung, modellAusEintrag, type Modell } from './schadenmodell'
import { aktivierungsKosten, effektiveSpalte, istBegabt, istUnfaehig, plan, postenInfo } from './steigerung'
import { abgeleitet, schrittKosten, normProbe } from './calc'
import { STANDARD_TALENTE } from './standard'
import { SKT_COLS } from './skt'
import type { SktCol } from './types'

export type Ziel = 'schaden' | 'asp' | 'vielseitigkeit'
export interface VorschlagZeile {
  ziel: Ziel; art: 'zauber' | 'zukauf' | 'neuZauber' | 'neuTalent'; name: string; von?: number; bis?: number
  kosten: number; effekt: number; einheit: string; apProEffekt: number; quelle?: 'Buch' | 'Vault'; hinweis?: string
}
export interface Vorschlag { zeilen: VorschlagZeile[]; summe: number; rest: number; budget: number; hinweise: string[] }

const probeWerte = (s: Spielstand, probe: string[]) => probe.map(p => s.held.eigenschaften[normProbe(p) as keyof Spielstand['held']['eigenschaften']]?.aktuell ?? 10)

interface Kandidat { name: string; modell: Modell; werte: number[]; zfw: number; kosten: number[]; gain: number[] }
/** Erwartungswert-Zuwachs je Steigerungsschritt eines Schadenszaubers (RS `rs`). */
export function schadenKandidaten(s: Spielstand, regeln: Regeldaten | null, rs: number): Kandidat[] {
  if (!regeln) return []
  const out: Kandidat[] = []
  for (const z of s.held.zauber) {
    const e = regeln.zauber.find(x => gleicherZauber(z.name, x)); if (!e) continue
    const m = modellAusEintrag(e); if (!m) continue
    const info = postenInfo(s, 'zauber', z.name); if (!info) continue
    const ziel = info.max ?? z.zfw + 15
    const p = ziel > z.zfw ? plan(s, 'zauber', z.name, ziel) : null
    const werte = probeWerte(s, z.probe)
    const kosten = p && !p.fehler ? p.schritte.map(x => x.kosten) : []
    const gain: number[] = []
    const asp = abgeleitet(s.held).AsP
    let vorher = erwartung(m, werte, z.zfw, rs, 0, asp).schaden
    for (let i = 0; i < kosten.length; i++) { const n = erwartung(m, werte, z.zfw + i + 1, rs, 0, asp).schaden; gain.push(n - vorher); vorher = n }
    out.push({ name: z.name, modell: m, werte, zfw: z.zfw, kosten, gain })
  }
  return out
}

/** Gierige Auswahl nach Zuwachs pro AP (Schritte je Wert nur der Reihe nach). Teilbudget je Ziel nach Gewichtung. */
export function schlageVor(s: Spielstand, regeln: Regeldaten | null, budget: number, gewichte: Partial<Record<Ziel, number>>, rs = 0): Vorschlag {
  const aktiv = (Object.keys(gewichte) as Ziel[]).filter(z => (gewichte[z] ?? 0) > 0)
  const summeGew = aktiv.reduce((a, z) => a + (gewichte[z] ?? 0), 0)
  const zeilen: VorschlagZeile[] = []
  const hinweise: string[] = []
  const teil = (z: Ziel) => (summeGew ? Math.floor((budget * (gewichte[z] ?? 0)) / summeGew) : 0)

  if (aktiv.includes('schaden')) {
    let rest = teil('schaden')
    const k = schadenKandidaten(s, regeln, rs)
    if (!k.length) hinweise.push('Schaden: keine Schadenszauber mit Regeldaten/Korrekturen gefunden.')
    const naechster = k.map(() => 0)
    const gewaehlt = k.map(() => ({ kosten: 0, gain: 0, n: 0 }))
    for (;;) {
      let best = -1, bestEff = 0
      k.forEach((c, i) => {
        const j = naechster[i]
        if (j >= c.kosten.length || c.kosten[j] > rest || c.gain[j] <= 1e-9) return
        const eff = c.gain[j] / c.kosten[j]
        if (eff > bestEff + 1e-12) { best = i; bestEff = eff }
      })
      if (best < 0) break
      const j = naechster[best]
      rest -= k[best].kosten[j]; gewaehlt[best].kosten += k[best].kosten[j]; gewaehlt[best].gain += k[best].gain[j]; gewaehlt[best].n++; naechster[best]++
    }
    k.forEach((c, i) => { const g = gewaehlt[i]; if (g.n) zeilen.push({ ziel: 'schaden', art: 'zauber', name: c.name, von: c.zfw, bis: c.zfw + g.n, kosten: g.kosten, effekt: g.gain, einheit: 'Ø Schaden', apProEffekt: g.kosten / g.gain, quelle: c.modell.quelle, hinweis: c.modell.quelle === 'Vault' ? 'Vault-Wert: bitte mit dem Buch abgleichen' : undefined }) })
  }
  if (aktiv.includes('asp')) {
    let rest = teil('asp'); const info = postenInfo(s, 'zukauf', 'AsP')
    const p = info && info.max && info.max > info.wert ? plan(s, 'zukauf', 'AsP', info.max) : null
    if (!p || p.fehler) hinweise.push('AsP: kein Zukauf möglich (kein Zauberer oder Maximum erreicht).')
    else {
      let n = 0, kosten = 0
      for (const st of p.schritte) { if (st.kosten > rest) break; rest -= st.kosten; kosten += st.kosten; n++ }
      if (n) zeilen.push({ ziel: 'asp', art: 'zukauf', name: 'AsP zukaufen', von: info!.wert, bis: info!.wert + n, kosten, effekt: n, einheit: 'AsP', apProEffekt: kosten / n })
    }
  }
  if (aktiv.includes('vielseitigkeit')) {
    let rest = teil('vielseitigkeit')
    const cands: { art: 'neuZauber' | 'neuTalent'; name: string; kosten: number; hinweis: string }[] = []
    for (const e of regeln?.zauber ?? []) {
      if (e.probe.length !== 3 || s.held.zauber.some(x => gleicherZauber(x.name, e))) continue
      const fake = { name: e.name, merkmal: e.merkmale.join(', ') }
      const basis = (SKT_COLS.includes(e.komplexitaet as SktCol) ? e.komplexitaet : 'C') as SktCol
      const col = effektiveSpalte(basis, { begabt: istBegabt(s.held, 'zauber', fake as never), unfaehig: istUnfaehig(s.held, 'zauber', fake as never), se: false, methode: 'normal', von: 0 }).spalte
      cands.push({ art: 'neuZauber', name: e.name, kosten: schrittKosten(col, 0), hinweis: `Komplexität ${e.komplexitaet}, Spalte ${col}${e.buch ? '' : ' (Vault)'}` })
    }
    for (const v of STANDARD_TALENTE.filter(t => t.typ === 'S' && !s.held.talente.some(t2 => t2.name === t.name))) {
      const k = aktivierungsKosten(s, v.name); if (k) cands.push({ art: 'neuTalent', name: v.name, kosten: k.kosten, hinweis: `Spezialtalent, Spalte ${k.spalte}` })
    }
    cands.sort((a, b) => a.kosten - b.kosten || a.name.localeCompare(b.name, 'de'))
    let n = 0
    for (const c of cands) { if (c.kosten > rest || n >= 8) continue; rest -= c.kosten; n++; zeilen.push({ ziel: 'vielseitigkeit', art: c.art, name: c.name, kosten: c.kosten, effekt: 1, einheit: 'neue Fähigkeit', apProEffekt: c.kosten, hinweis: `${c.hinweis}. Repräsentation/Mentor nicht geprüft.` }) }
    if (!cands.length) hinweise.push('Vielseitigkeit: keine Kandidaten (Regeldaten laden für neue Zauber).')
  }
  const summe = zeilen.reduce((a, z) => a + z.kosten, 0)
  return { zeilen, summe, rest: budget - summe, budget, hinweise }
}
