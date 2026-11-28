import { ATTRS, type Held, type Spielstand } from './types'
import { STANDARD_KAMPFTALENTE, STANDARD_TALENTE } from './standard'
import { basis } from './calc'

export function neuerHeld(name = 'Neuer Held'): Spielstand {
  const eigenschaften = Object.fromEntries(ATTRS.map(a => [a, { aktuell: 8, gen: 8, mod: 0, zukauf: 0 }])) as Held['eigenschaften']
  const held: Held = {
    name, spieler: '', rasse: '', kultur: '', profession: '', geschlecht: '', tsatag: '', groesse: '', gewicht: '', haar: '', augen: '',
    sozialstatus: 0, eigenschaften, apGesamt: 0, vorteile: [], nachteileText: '',
    talente: STANDARD_TALENTE.filter(t => t.typ === 'B').map(({ typ: _t, ...t }) => ({ ...t, taw: 0 })),
    sprachen: [],
    kampftalente: STANDARD_KAMPFTALENTE.map(k => ({ name: k.name, skt: k.skt, be: k.be, taw: 0, atPlus: 0 })),
    zauber: [], sf: [], waffen: [], ruestung: { name: '–', rs: 0, be: 0, gewoehnung: 0 },
    geld: { D: 0, S: 0, H: 0, K: 0 }, ausruestung: [],
    abgeleitet: { LeP: { bogen: 0, mod: 0 }, AuP: { bogen: 0, mod: 0 }, AsP: { bogen: 0, mod: 0 }, MR: { bogen: 0, mod: 0 }, INI: { bogen: 0, mod: 0 }, AT: { bogen: 0, mod: 0 }, PA: { bogen: 0, mod: 0 }, FK: { bogen: 0, mod: 0 }, Wundschwelle: 4 },
  }
  const b = basis(held)
  return { version: 1, held, apFrei: 0, apAusgegeben: 0, log: [], status: { lep: b.LeP, aup: b.AuP, asp: 0, wunden: 0 } }
}
