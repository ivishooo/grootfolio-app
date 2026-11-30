/**
 * Calendario propio de GrootFolio (GF-021). Lógica pura que comparten el
 * `DatePicker` de la web y el `DateField` de mobile, para que los dos armen la
 * misma grilla, en castellano y con la semana arrancando el lunes (como en
 * Argentina), en vez del selector genérico del navegador o del sistema.
 *
 * Las fechas viajan como `YYYY-MM-DD` (el mismo formato que `<input
 * type="date">`), así se siguen guardando con `dateInputToISO`. Al ser
 * zero-padded, se comparan como strings: '2026-01-31' < '2026-11-30'.
 */

export const MESES = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
] as const

export const MESES_CORTOS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'] as const

/** Encabezado de la grilla, de lunes a domingo. */
export const DIAS_SEMANA = ['L', 'M', 'M', 'J', 'V', 'S', 'D'] as const
export const DIAS_SEMANA_LARGOS = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'] as const

export interface Ymd {
  year: number
  /** 0 = enero. */
  month: number
  day: number
}

const pad = (n: number) => String(n).padStart(2, '0')

export function toYmd(year: number, month: number, day: number): string {
  return `${year}-${pad(month + 1)}-${pad(day)}`
}

/** `YYYY-MM-DD` → partes, o null si no es una fecha real (31/02 no pasa). */
export function parseYmd(value: string | null | undefined): Ymd | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value ?? '')
  if (!m) return null
  const year = Number(m[1])
  const month = Number(m[2]) - 1
  const day = Number(m[3])
  const d = new Date(year, month, day)
  if (d.getFullYear() !== year || d.getMonth() !== month || d.getDate() !== day) return null
  return { year, month, day }
}

/** Fecha local de hoy (o de `date`) como `YYYY-MM-DD`. */
export function todayYmd(date: Date = new Date()): string {
  return toYmd(date.getFullYear(), date.getMonth(), date.getDate())
}

/** Suma días respetando cambios de mes y año. */
export function addDaysYmd(value: string, days: number): string {
  const p = parseYmd(value)
  if (!p) return value
  const d = new Date(p.year, p.month, p.day + days)
  return toYmd(d.getFullYear(), d.getMonth(), d.getDate())
}

/** Mes siguiente / anterior: `{ year, month }`. */
export function addMonths(year: number, month: number, delta: number): { year: number; month: number } {
  const d = new Date(year, month + delta, 1)
  return { year: d.getFullYear(), month: d.getMonth() }
}

export function daysInMonth(year: number, month: number): number {
  return new Date(year, month + 1, 0).getDate()
}

/** Lunes = 0 … domingo = 6. */
export function weekdayMondayFirst(year: number, month: number, day: number): number {
  return (new Date(year, month, day).getDay() + 6) % 7
}

export interface CalendarCell {
  ymd: string
  day: number
  /** false para los días del mes anterior/siguiente que completan la grilla. */
  inMonth: boolean
}

/**
 * Grilla de 6 semanas × 7 días (42 celdas) que arranca el lunes. Siempre 6
 * filas para que el popover no cambie de alto al pasar de mes.
 */
export function monthGrid(year: number, month: number): CalendarCell[] {
  const offset = weekdayMondayFirst(year, month, 1)
  return Array.from({ length: 42 }, (_, i) => {
    const d = new Date(year, month, 1 - offset + i)
    return { ymd: toYmd(d.getFullYear(), d.getMonth(), d.getDate()), day: d.getDate(), inMonth: d.getMonth() === month }
  })
}

/** `true` si `value` cae dentro de [min, max] (los extremos son opcionales). */
export function isYmdInRange(value: string, min?: string | null, max?: string | null): boolean {
  if (min && value < min) return false
  if (max && value > max) return false
  return true
}

/** «30/11/2026». */
export function formatYmd(value: string | null | undefined): string {
  const p = parseYmd(value)
  return p ? `${pad(p.day)}/${pad(p.month + 1)}/${p.year}` : ''
}

/** «lunes 30 de noviembre de 2026» (lectores de pantalla y títulos). */
export function formatYmdLong(value: string | null | undefined): string {
  const p = parseYmd(value)
  if (!p) return ''
  return `${DIAS_SEMANA_LARGOS[weekdayMondayFirst(p.year, p.month, p.day)]} ${p.day} de ${MESES[p.month]} de ${p.year}`
}

/**
 * Lo que se escribe a mano en mobile («30/11/2026», «3/1/26») a `YYYY-MM-DD`,
 * o '' si no es una fecha real. Años de dos cifras se leen como 20xx.
 */
export function ddmmyyyyToYmd(input: string): string {
  const m = /^\s*(\d{1,2})[/.-](\d{1,2})[/.-](\d{2}|\d{4})\s*$/.exec(input)
  if (!m) return ''
  const year = m[3]!.length === 2 ? 2000 + Number(m[3]) : Number(m[3])
  const ymd = toYmd(year, Number(m[2]) - 1, Number(m[1]))
  return parseYmd(ymd) ? ymd : ''
}

/** «Hoy», «Ayer» o «30/11/2026»: etiqueta corta para el campo cerrado. */
export function relativeYmdLabel(value: string, today: string = todayYmd()): string {
  if (value === today) return 'Hoy'
  if (value === addDaysYmd(today, -1)) return 'Ayer'
  if (value === addDaysYmd(today, 1)) return 'Mañana'
  return ''
}
