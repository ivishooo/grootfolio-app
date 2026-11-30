import { describe, expect, it } from 'vitest'
import {
  addDaysYmd,
  addMonths,
  ddmmyyyyToYmd,
  formatYmd,
  formatYmdLong,
  isYmdInRange,
  monthGrid,
  parseYmd,
  relativeYmdLabel,
  todayYmd,
} from './calendar'

describe('calendario (GF-021)', () => {
  it('monthGrid arranca el lunes y siempre tiene 42 celdas', () => {
    // 1/11/2026 es domingo: la grilla arranca el lunes 26/10.
    const g = monthGrid(2026, 10)
    expect(g).toHaveLength(42)
    expect(g[0]).toEqual({ ymd: '2026-10-26', day: 26, inMonth: false })
    expect(g[6]).toEqual({ ymd: '2026-11-01', day: 1, inMonth: true })
    expect(g.filter((c) => c.inMonth)).toHaveLength(30)
    expect(g[41]!.ymd).toBe('2026-12-06')
  })

  it('monthGrid con un mes que arranca en lunes no deja una semana vacía adelante', () => {
    // 1/6/2026 es lunes.
    expect(monthGrid(2026, 5)[0]).toEqual({ ymd: '2026-06-01', day: 1, inMonth: true })
  })

  it('parseYmd rechaza fechas que no existen', () => {
    expect(parseYmd('2026-02-29')).toBeNull()
    expect(parseYmd('2028-02-29')).toEqual({ year: 2028, month: 1, day: 29 })
    expect(parseYmd('30/11/2026')).toBeNull()
    expect(parseYmd('')).toBeNull()
  })

  it('addDaysYmd y addMonths cruzan meses y años', () => {
    expect(addDaysYmd('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDaysYmd('2026-03-01', -1)).toBe('2026-02-28')
    expect(addMonths(2026, 11, 1)).toEqual({ year: 2027, month: 0 })
    expect(addMonths(2026, 0, -1)).toEqual({ year: 2025, month: 11 })
  })

  it('isYmdInRange compara como strings', () => {
    expect(isYmdInRange('2026-11-30', undefined, '2026-11-30')).toBe(true)
    expect(isYmdInRange('2026-12-01', undefined, '2026-11-30')).toBe(false)
    expect(isYmdInRange('2026-01-01', '2026-01-02')).toBe(false)
  })

  it('formatea corto y largo en castellano', () => {
    expect(formatYmd('2026-11-30')).toBe('30/11/2026')
    expect(formatYmdLong('2026-11-30')).toBe('lunes 30 de noviembre de 2026')
    expect(formatYmd('nada')).toBe('')
  })

  it('ddmmyyyyToYmd acepta lo que se escribe a mano', () => {
    expect(ddmmyyyyToYmd('30/11/2026')).toBe('2026-11-30')
    expect(ddmmyyyyToYmd('3/1/26')).toBe('2026-01-03')
    expect(ddmmyyyyToYmd('31/02/2026')).toBe('')
    expect(ddmmyyyyToYmd('2026-11-30')).toBe('')
  })

  it('relativeYmdLabel dice Hoy y Ayer', () => {
    const hoy = todayYmd(new Date(2026, 10, 30))
    expect(relativeYmdLabel('2026-11-30', hoy)).toBe('Hoy')
    expect(relativeYmdLabel('2026-11-29', hoy)).toBe('Ayer')
    expect(relativeYmdLabel('2026-11-01', hoy)).toBe('')
  })
})
