# DSA 4.1 Heldenbogen

Privates Web-Tool für einen DSA-4.1-Helden (Vite, React, TypeScript). Keine Server, keine Cloud: der Spielstand liegt im Browser (localStorage) und lässt sich als JSON exportieren/importieren.

## Start

```bash
npm install
npm run dev      # http://localhost:5173
npm test         # Rechenlogik (Proben, Steigerungskosten, eBE)
```

Beim ersten Start die Heldendatei über **Held importieren** laden. Die Heldendaten und Regeltabellen liegen bewusst **nicht** im Repository (`private/` ist in `.gitignore`).

## Funktionen

- **Bogen**: Person, Eigenschaften, LeP/AuP/AsP/Wunden-Tracker, abgeleitete Werte, Vor-/Nachteile, SF, Sprachen, Besitz
- **Talente / Zauber / Kampf**: Steigern mit AP-Kosten laut Steigerungstabelle (Spalten A+ bis H), Maximalwert = höchste Eigenschaft der Probe + 2, Undo der letzten Steigerung
- **Kampf**: eff. BE (Rüstung − Rüstungsgewöhnung), INI, AT/PA je Waffe, AT/PA-Verteilung je Kampftalent
- **Würfler**: 3W20-Proben (TaP*, Doppel-/Dreifach-1/20, negative eff. TaW senkt Eigenschaften), Talent- und Zauberproben per 🎲

## Datenformat

`{ version, held, skt, sktCols, apFrei, apAusgegeben, status, log }` – siehe `src/lib/types.ts`.

## Bekannte Lücken

- Eigenschaften steigern, SF/Vor-/Nachteile kaufen, Liturgien, Ausrüstungsverwaltung fehlen.
- Probe-Zusätze (+MR, Eigenschaft „Eign“) über das Zusatzfeld.
