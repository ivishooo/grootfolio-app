/**
 * Selector de fechas de GrootFolio (GF-021). Reemplaza al `<input type="date">`
 * del navegador, que en cada sistema se ve distinto (en inglés, con la semana
 * arrancando el domingo y los colores del SO). Este va con la marca: naranja de
 * Groot, castellano, semana de lunes a domingo, atajos «Hoy» y «Ayer».
 *
 * - `value` / `onChange` en `YYYY-MM-DD`, igual que el input nativo, así que los
 *   formularios siguen guardando con `dateInputToISO` sin cambios.
 * - Tres vistas: días, meses y años (tocando el título del mes).
 * - Teclado: flechas mueven el foco, RePág/AvPág cambian de mes, Inicio/Fin van
 *   al comienzo/fin de la semana, Enter elige y Esc cierra.
 * - El calendario sale por un portal con posición fija: así no lo recortan los
 *   modales con scroll, y se abre hacia arriba si abajo no entra.
 *
 * La grilla la arma `monthGrid` de `@grootfolio/shared`, la misma que usa el
 * `DateField` de mobile.
 */
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react'
import { createPortal } from 'react-dom'
import {
  DIAS_SEMANA,
  MESES,
  MESES_CORTOS,
  addDaysYmd,
  addMonths,
  formatYmd,
  formatYmdLong,
  isYmdInRange,
  monthGrid,
  parseYmd,
  relativeYmdLabel,
  todayYmd,
  toYmd,
} from '@grootfolio/shared'

export interface DatePickerProps {
  value: string
  onChange: (value: string) => void
  /** `YYYY-MM-DD` inclusive. */
  min?: string
  max?: string
  id?: string
  placeholder?: string
  /** Clases del botón que hace de campo, para que tome el alto del formulario. */
  className?: string
  'aria-label'?: string
  'aria-invalid'?: boolean
  'aria-describedby'?: string
  /** Muestra «Borrar» en el pie (campos opcionales). */
  clearable?: boolean
  disabled?: boolean
}

type View = 'days' | 'months' | 'years'

const FIELD =
  'h-[46px] w-full rounded-[10px] border border-ctl bg-surface px-3 text-[15px] text-ink focus:outline-none focus:ring-2 focus:ring-brand-500'

export function CalendarIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3.5" y="5" width="17" height="15.5" rx="3" />
      <path d="M3.5 10h17M8 3v4M16 3v4" />
      <circle cx="12" cy="15" r="1.3" fill="currentColor" stroke="none" />
    </svg>
  )
}

function Chevron({ dir }: { dir: 'left' | 'right' | 'down' }) {
  const d = dir === 'left' ? 'M15 6l-6 6 6 6' : dir === 'right' ? 'M9 6l6 6-6 6' : 'M6 9l6 6 6-6'
  return (
    <svg width={dir === 'down' ? 14 : 18} height={dir === 'down' ? 14 : 18} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  )
}

export function DatePicker({
  value,
  onChange,
  min,
  max,
  id,
  placeholder = 'Elegí una fecha',
  className = FIELD,
  clearable,
  disabled,
  ...aria
}: DatePickerProps) {
  const today = todayYmd()
  const selected = parseYmd(value) ? value : ''
  const start = parseYmd(selected || (max && today > max ? max : min && today < min ? min : today))!

  const [open, setOpen] = useState(false)
  const [view, setView] = useState<View>('days')
  const [cursor, setCursor] = useState({ year: start.year, month: start.month })
  const [focused, setFocused] = useState(selected || today)
  const [pos, setPos] = useState<CSSProperties>({})

  const rootRef = useRef<HTMLDivElement>(null)
  const popRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const gridRef = useRef<HTMLDivElement>(null)
  const dialogId = useId()

  const close = useCallback((refocus = true) => {
    setOpen(false)
    if (refocus) triggerRef.current?.focus()
  }, [])

  // Click afuera (del campo y del popover, que vive en otro lugar del DOM).
  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent | TouchEvent) => {
      const t = e.target as Node
      if (rootRef.current?.contains(t) || popRef.current?.contains(t)) return
      setOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('touchstart', onDown)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('touchstart', onDown)
    }
  }, [open])

  const openPicker = () => {
    if (disabled) return
    const p = parseYmd(selected || today)!
    setCursor({ year: p.year, month: p.month })
    setFocused(selected || (isYmdInRange(today, min, max) ? today : (max ?? min ?? today)))
    setView('days')
    setOpen(true)
  }

  // Posición fija pegada al campo. ¿Entra abajo? Si no, arriba. Se recalcula
  // con el scroll (de la página o del modal) y al cambiar el tamaño.
  useLayoutEffect(() => {
    if (!open) return
    const place = () => {
      const r = rootRef.current?.getBoundingClientRect()
      if (!r) return
      const h = popRef.current?.offsetHeight ?? 390
      const w = Math.min(312, window.innerWidth - 32)
      const up = window.innerHeight - r.bottom < h + 12 && r.top > h + 12
      const left = Math.max(16, Math.min(r.left, window.innerWidth - w - 16))
      setPos(up ? { left, bottom: window.innerHeight - r.top + 6, width: w } : { left, top: r.bottom + 6, width: w })
    }
    place()
    window.addEventListener('resize', place)
    window.addEventListener('scroll', place, true)
    return () => {
      window.removeEventListener('resize', place)
      window.removeEventListener('scroll', place, true)
    }
  }, [open, view])

  // Foco en el día activo al abrir y al moverse con el teclado.
  useEffect(() => {
    if (!open || view !== 'days') return
    gridRef.current?.querySelector<HTMLButtonElement>(`[data-ymd="${focused}"]`)?.focus({ preventScroll: true })
  }, [open, view, focused, cursor])

  const pick = (ymd: string) => {
    if (!isYmdInRange(ymd, min, max)) return
    onChange(ymd)
    close()
  }

  const moveFocus = (next: string) => {
    if (!isYmdInRange(next, min, max)) return
    const p = parseYmd(next)!
    setFocused(next)
    if (p.year !== cursor.year || p.month !== cursor.month) setCursor({ year: p.year, month: p.month })
  }

  const onGridKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const p = parseYmd(focused)!
    const keyMap: Record<string, () => string> = {
      ArrowLeft: () => addDaysYmd(focused, -1),
      ArrowRight: () => addDaysYmd(focused, 1),
      ArrowUp: () => addDaysYmd(focused, -7),
      ArrowDown: () => addDaysYmd(focused, 7),
      Home: () => addDaysYmd(focused, -((new Date(p.year, p.month, p.day).getDay() + 6) % 7)),
      End: () => addDaysYmd(focused, 6 - ((new Date(p.year, p.month, p.day).getDay() + 6) % 7)),
      PageUp: () => {
        const m = addMonths(p.year, p.month, e.shiftKey ? -12 : -1)
        return toYmd(m.year, m.month, Math.min(p.day, new Date(m.year, m.month + 1, 0).getDate()))
      },
      PageDown: () => {
        const m = addMonths(p.year, p.month, e.shiftKey ? 12 : 1)
        return toYmd(m.year, m.month, Math.min(p.day, new Date(m.year, m.month + 1, 0).getDate()))
      },
    }
    const fn = keyMap[e.key]
    if (fn) {
      e.preventDefault()
      moveFocus(fn())
    }
  }

  const monthAllowed = (year: number, month: number) => {
    const first = toYmd(year, month, 1)
    const last = toYmd(year, month, new Date(year, month + 1, 0).getDate())
    return !(max && first > max) && !(min && last < min)
  }
  const prev = addMonths(cursor.year, cursor.month, -1)
  const next = addMonths(cursor.year, cursor.month, 1)
  const canPrev = view === 'days' ? monthAllowed(prev.year, prev.month) : !(min && `${cursor.year - (view === 'years' ? 12 : 1)}-12-31` < min)
  const canNext = view === 'days' ? monthAllowed(next.year, next.month) : !(max && `${cursor.year + (view === 'years' ? 12 : 1)}-01-01` > max)

  const step = (dir: -1 | 1) => {
    if (view === 'days') setCursor(dir < 0 ? prev : next)
    else setCursor((c) => ({ ...c, year: c.year + dir * (view === 'years' ? 12 : 1) }))
  }

  const yesterday = addDaysYmd(today, -1)
  const shortcuts = [
    { label: 'Hoy', ymd: today },
    { label: 'Ayer', ymd: yesterday },
  ].filter((s) => isYmdInRange(s.ymd, min, max))

  const relative = selected ? relativeYmdLabel(selected, today) : ''
  const yearsStart = cursor.year - (cursor.year % 12)

  return (
    <div ref={rootRef} className="relative">
      <button
        ref={triggerRef}
        id={id}
        type="button"
        disabled={disabled}
        onClick={() => (open ? close(false) : openPicker())}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown' && !open) {
            e.preventDefault()
            openPicker()
          }
        }}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? dialogId : undefined}
        aria-label={aria['aria-label'] ? `${aria['aria-label']}: ${selected ? formatYmdLong(selected) : 'sin fecha'}` : undefined}
        aria-invalid={aria['aria-invalid']}
        aria-describedby={aria['aria-describedby']}
        className={`${className} flex items-center gap-2 text-left disabled:opacity-60 aria-[invalid=true]:border-neg ${open ? 'ring-2 ring-brand-500' : ''}`}
      >
        <span title={relative || undefined} className={`min-w-0 flex-1 truncate tabular-nums ${selected ? '' : 'text-ink-3'}`}>
          {selected ? formatYmd(selected) : placeholder}
        </span>
        <span className="shrink-0 text-brand-ink">
          <CalendarIcon />
        </span>
      </button>

      {open &&
        createPortal(
        <div
          ref={popRef}
          id={dialogId}
          role="dialog"
          aria-modal="false"
          aria-label="Elegir fecha"
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              e.stopPropagation()
              close()
            }
          }}
          style={{ position: 'fixed', ...pos }}
          className="z-[90] rounded-2xl border border-line bg-surface p-3 text-ink shadow-[0_16px_40px_rgba(15,23,42,.16)] dark:shadow-[0_16px_40px_rgba(0,0,0,.5)]"
        >
          {/* Encabezado: «noviembre 2026 ▾» y flechas */}
          <div className="mb-2 flex items-center gap-1">
            <button
              type="button"
              onClick={() => setView((v) => (v === 'days' ? 'months' : v === 'months' ? 'years' : 'days'))}
              className="flex h-9 items-center gap-1 rounded-lg px-2 text-[15px] font-bold capitalize hover:bg-muted"
              aria-label={view === 'days' ? 'Elegir mes y año' : view === 'months' ? 'Elegir año' : 'Volver a los días'}
            >
              {view === 'days' && `${MESES[cursor.month]} ${cursor.year}`}
              {view === 'months' && cursor.year}
              {view === 'years' && `${yearsStart} – ${yearsStart + 11}`}
              <span className={`text-ink-3 transition-transform ${view !== 'days' ? 'rotate-180' : ''}`}>
                <Chevron dir="down" />
              </span>
            </button>
            <span className="flex-1" />
            <button type="button" onClick={() => step(-1)} disabled={!canPrev} aria-label="Anterior" className="grid h-9 w-9 place-items-center rounded-lg text-ink-2 hover:bg-muted disabled:opacity-30">
              <Chevron dir="left" />
            </button>
            <button type="button" onClick={() => step(1)} disabled={!canNext} aria-label="Siguiente" className="grid h-9 w-9 place-items-center rounded-lg text-ink-2 hover:bg-muted disabled:opacity-30">
              <Chevron dir="right" />
            </button>
          </div>

          {view === 'days' && (
            <>
              <div className="grid grid-cols-7 pb-1 text-center text-[11.5px] font-semibold uppercase tracking-wide text-ink-3" aria-hidden="true">
                {DIAS_SEMANA.map((d, i) => (
                  <span key={i} className={i >= 5 ? 'text-brand-ink' : ''}>{d}</span>
                ))}
              </div>
              <div ref={gridRef} role="grid" aria-label={`${MESES[cursor.month]} ${cursor.year}`} onKeyDown={onGridKey} className="grid grid-cols-7 gap-y-0.5">
                {monthGrid(cursor.year, cursor.month).map((c) => {
                  const isSel = c.ymd === selected
                  const isToday = c.ymd === today
                  const allowed = isYmdInRange(c.ymd, min, max)
                  return (
                    <button
                      key={c.ymd}
                      type="button"
                      role="gridcell"
                      data-ymd={c.ymd}
                      tabIndex={c.ymd === focused ? 0 : -1}
                      disabled={!allowed}
                      aria-selected={isSel}
                      aria-current={isToday ? 'date' : undefined}
                      aria-label={formatYmdLong(c.ymd)}
                      onClick={() => pick(c.ymd)}
                      className={[
                        'mx-auto grid h-[38px] w-[38px] place-items-center rounded-full text-[14px] tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-1 focus-visible:ring-offset-surface',
                        isSel
                          ? 'bg-brand-500 font-bold text-white shadow-[0_2px_6px_rgba(234,88,12,.35)]'
                          : isToday
                            ? 'font-bold text-brand-ink ring-1 ring-inset ring-brand-500 hover:bg-brand-subtle'
                            : c.inMonth
                              ? 'text-ink hover:bg-brand-subtle'
                              : 'text-ink-3 hover:bg-muted',
                        !allowed ? 'cursor-not-allowed !bg-transparent !text-ink-3 opacity-35 !shadow-none !ring-0' : '',
                      ].join(' ')}
                    >
                      {c.day}
                    </button>
                  )
                })}
              </div>
            </>
          )}

          {view === 'months' && (
            <div className="grid grid-cols-3 gap-1.5 py-1">
              {MESES_CORTOS.map((m, i) => {
                const on = selected && parseYmd(selected)!.year === cursor.year && parseYmd(selected)!.month === i
                const allowed = monthAllowed(cursor.year, i)
                return (
                  <button
                    key={m}
                    type="button"
                    disabled={!allowed}
                    onClick={() => {
                      setCursor((c) => ({ ...c, month: i }))
                      setView('days')
                    }}
                    className={`h-11 rounded-xl text-sm font-semibold capitalize disabled:opacity-30 ${on ? 'bg-brand-500 text-white' : 'hover:bg-brand-subtle'}`}
                  >
                    {m}
                  </button>
                )
              })}
            </div>
          )}

          {view === 'years' && (
            <div className="grid grid-cols-3 gap-1.5 py-1">
              {Array.from({ length: 12 }, (_, i) => yearsStart + i).map((y) => {
                const on = selected && parseYmd(selected)!.year === y
                const allowed = !(max && `${y}-01-01` > max) && !(min && `${y}-12-31` < min)
                return (
                  <button
                    key={y}
                    type="button"
                    disabled={!allowed}
                    onClick={() => {
                      setCursor((c) => ({ ...c, year: y }))
                      setView('months')
                    }}
                    className={`h-11 rounded-xl text-sm font-semibold tabular-nums disabled:opacity-30 ${on ? 'bg-brand-500 text-white' : y === parseYmd(today)!.year ? 'text-brand-ink ring-1 ring-inset ring-brand-500 hover:bg-brand-subtle' : 'hover:bg-brand-subtle'}`}
                  >
                    {y}
                  </button>
                )
              })}
            </div>
          )}

          {/* Pie: atajos */}
          <div className="mt-2 flex items-center gap-1.5 border-t border-line pt-2.5">
            {shortcuts.map((s) => (
              <button
                key={s.label}
                type="button"
                onClick={() => pick(s.ymd)}
                className={`h-8 rounded-full px-3 text-[13px] font-semibold ${s.ymd === selected ? 'bg-brand-500 text-white' : 'bg-brand-subtle text-brand-ink hover:brightness-95'}`}
              >
                {s.label}
              </button>
            ))}
            <span className="flex-1" />
            {clearable && selected && (
              <button
                type="button"
                onClick={() => {
                  onChange('')
                  close()
                }}
                className="h-8 rounded-full px-3 text-[13px] font-semibold text-ink-3 hover:bg-muted hover:text-ink"
              >
                Borrar
              </button>
            )}
          </div>
        </div>,
          document.body,
        )}
    </div>
  )
}
