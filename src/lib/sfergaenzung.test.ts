import { describe, expect, it } from 'vitest'
import { SF_ERGAENZUNG, sfErgaenzung } from './sfergaenzung'

describe('ergänzte SF-Beschreibungen', () => {
  it('jede hat Text und Quelle', () => {
    const l = Object.values(SF_ERGAENZUNG)
    expect(l).toHaveLength(36)
    expect(l.filter(x => x.t.length < 40 || !x.q)).toEqual([])
  })
  it('findet Namen unabhängig von Schreibweise und trennt Zusätze', () => {
    expect(sfErgaenzung('Kontakt zum Großen Geist')).toBeDefined()
    expect(sfErgaenzung('Spontanzeichen (Runenkunde)')!.t).not.toBe(sfErgaenzung('Spontanzeichen (Arkanoglyphen)')!.t)
    expect(sfErgaenzung('Sprungtritt')).toBeUndefined()
  })
})
