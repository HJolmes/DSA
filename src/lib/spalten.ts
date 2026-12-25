export interface Wort { text: string; x0: number; x1: number }
export interface Zeile { y: number; woerter: Wort[] }

/** Zweispaltige Buchseiten: Tesseract setzt Zeilen oft quer über beide Spalten zusammen. Hier wird jede Zeile an der größten Lücke
 *  in der Seitenmitte geteilt und erst die linke, dann die rechte Spalte ausgegeben. Einspaltige Zeilen (Titel, „Probe:“) bleiben links. */
export function spaltenText(zeilen: Zeile[]): string {
  const alle = zeilen.flatMap(z => z.woerter)
  if (!alle.length) return ''
  const von = Math.min(...alle.map(w => w.x0)), bis = Math.max(...alle.map(w => w.x1)), breite = bis - von
  const mitte0 = von + breite * 0.3, mitte1 = von + breite * 0.7, minLuecke = breite * 0.03
  // Eine Spaltenlücke ist deutlich breiter als ein normaler Wortabstand (sonst werden schmale Texte mitten im Satz geteilt)
  const abst = zeilen.flatMap(z => { const w = [...z.woerter].filter(x => x.text.trim()).sort((a, b) => a.x0 - b.x0); return w.slice(1).map((x, i) => x.x0 - w[i].x1) }).filter(x => x > 0).sort((a, b) => a - b)
  const wortAbstand = abst[Math.floor((abst.length - 1) / 2)] ?? 0
  const links: string[] = [], rechts: string[] = []
  const sort = [...zeilen].sort((a, b) => a.y - b.y)
  for (const z of sort) {
    const w = [...z.woerter].filter(x => x.text.trim()).sort((a, b) => a.x0 - b.x0)
    if (!w.length) continue
    let teil = -1, best = 0
    for (let i = 0; i + 1 < w.length; i++) {
      const luecke = w[i + 1].x0 - w[i].x1, m = (w[i].x1 + w[i + 1].x0) / 2
      if (luecke >= Math.max(minLuecke, wortAbstand * (w[i].text.endsWith(':') ? 4 : 2)) && m >= mitte0 && m <= mitte1 && luecke > best) { best = luecke; teil = i }
    }
    // senkrechter Strich zwischen den Spalten, den die Erkennung als Wort liest
    const strich = w.findIndex((x, i) => /^[|!Il]$/.test(x.text) && i > 0 && i < w.length - 1 && (x.x0 + x.x1) / 2 >= mitte0 && (x.x0 + x.x1) / 2 <= mitte1)
    const j = (s: Wort[]) => s.map(x => x.text).join(' ').replace(/^\s*\|\s*|\s*\|\s*$/g, '').trim()
    if (strich > 0 && teil < 0) { links.push(j(w.slice(0, strich))); rechts.push(j(w.slice(strich + 1))) }
    else if (teil >= 0) { links.push(j(w.slice(0, teil + 1))); rechts.push(j(w.slice(teil + 1))) }
    else links.push(j(w))
  }
  return [...links, '', ...rechts].filter((l, i, a) => l || (i > 0 && a[i - 1])).join('\n')
}
