/**
 * Selector de fechas de GrootFolio en mobile (GF-021). Reemplaza al campo de
 * texto «dd/mm/aaaa» de Cargar activo y Editar operación, y al picker nativo
 * del sistema de la suspensión, por un calendario con la marca: naranja de
 * Groot, castellano, semana de lunes a domingo y atajos «Hoy» / «Ayer».
 *
 * El calendario se despliega en línea, debajo del campo, en vez de abrir otro
 * modal: así anda igual en una pantalla y adentro de un BottomSheet (un Modal
 * arriba de otro Modal en iOS no se presenta).
 *
 * `value` / `onChange` en `YYYY-MM-DD`, como el `DatePicker` de la web; la
 * grilla sale de `monthGrid` de `@grootfolio/shared`, la misma de los dos.
 */
import { useState } from 'react'
import { Text, TouchableOpacity, View } from 'react-native'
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
import { useTheme } from '@/theme/ThemeProvider'
import { CalendarIcon, ChevronIcon } from './icons'

interface DateFieldProps {
  label?: string
  value: string
  onChange: (value: string) => void
  /** `YYYY-MM-DD` inclusive. */
  min?: string
  max?: string
  error?: string
  placeholder?: string
  testID?: string
  /** Alto del campo cerrado (48 en los formularios grandes). */
  height?: number
}

const CELL = 40

export function DateField({ label, value, onChange, min, max, error, placeholder = 'Elegí una fecha', testID, height = 46 }: DateFieldProps) {
  const { theme } = useTheme()
  const today = todayYmd()
  const selected = parseYmd(value) ? value : ''
  const [open, setOpen] = useState(false)
  const [view, setView] = useState<'days' | 'months'>('days')
  const start = parseYmd(selected || (max && today > max ? max : min && today < min ? min : today))!
  const [cursor, setCursor] = useState({ year: start.year, month: start.month })

  const toggle = () => {
    if (!open) {
      setCursor({ year: start.year, month: start.month })
      setView('days')
    }
    setOpen((o) => !o)
  }
  const pick = (ymd: string) => {
    if (!isYmdInRange(ymd, min, max)) return
    onChange(ymd)
    setOpen(false)
  }

  const monthAllowed = (year: number, month: number) => {
    const first = toYmd(year, month, 1)
    const last = toYmd(year, month, new Date(year, month + 1, 0).getDate())
    return !(max && first > max) && !(min && last < min)
  }
  const prev = view === 'days' ? addMonths(cursor.year, cursor.month, -1) : { year: cursor.year - 1, month: cursor.month }
  const next = view === 'days' ? addMonths(cursor.year, cursor.month, 1) : { year: cursor.year + 1, month: cursor.month }
  const canPrev = view === 'days' ? monthAllowed(prev.year, prev.month) : !(min && `${prev.year}-12-31` < min)
  const canNext = view === 'days' ? monthAllowed(next.year, next.month) : !(max && `${next.year}-01-01` > max)

  const relative = selected ? relativeYmdLabel(selected, today) : ''
  const shortcuts = [
    { label: 'Hoy', ymd: today },
    { label: 'Ayer', ymd: addDaysYmd(today, -1) },
  ].filter((s) => isYmdInRange(s.ymd, min, max))

  const navBtn = (dir: 'left' | 'right', enabled: boolean, onPress: () => void) => (
    <TouchableOpacity
      onPress={onPress}
      disabled={!enabled}
      accessibilityRole="button"
      accessibilityLabel={dir === 'left' ? 'Anterior' : 'Siguiente'}
      hitSlop={6}
      style={{ width: 40, height: 40, borderRadius: 10, alignItems: 'center', justifyContent: 'center', opacity: enabled ? 1 : 0.3 }}
    >
      <ChevronIcon dir={dir} color={theme.text.secondary} />
    </TouchableOpacity>
  )

  return (
    <View style={{ gap: 6 }}>
      {label ? <Text style={{ color: theme.text.primary, fontSize: 13, fontWeight: '600' }}>{label}</Text> : null}
      <TouchableOpacity
        testID={testID}
        onPress={toggle}
        accessibilityRole="button"
        accessibilityLabel={`${label ?? 'Fecha'}: ${selected ? formatYmdLong(selected) : 'sin fecha'}`}
        accessibilityHint={open ? 'Cierra el calendario' : 'Abre el calendario'}
        accessibilityState={{ expanded: open }}
        style={{
          height,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 8,
          paddingHorizontal: 12,
          borderRadius: 10,
          borderWidth: open ? 2 : 1,
          borderColor: error ? theme.danger.solid : open ? theme.brand.solid : theme.border.strong,
          backgroundColor: theme.background.surface,
        }}
      >
        <Text style={{ flex: 1, color: selected ? theme.text.primary : theme.text.placeholder, fontSize: 15, fontVariant: ['tabular-nums'] }}>
          {selected ? formatYmd(selected) : placeholder}
          {relative ? <Text style={{ color: theme.text.muted, fontSize: 13 }}>{`  ·  ${relative}`}</Text> : null}
        </Text>
        <CalendarIcon color={theme.brand.ink} />
      </TouchableOpacity>
      {error ? <Text style={{ color: theme.danger.solid, fontSize: 12 }}>{error}</Text> : null}

      {open && (
        <View
          testID={testID ? `${testID}-calendario` : undefined}
          style={{
            marginTop: 2,
            padding: 10,
            borderRadius: 16,
            borderWidth: 1,
            borderColor: theme.border.default,
            backgroundColor: theme.background.elevated,
            shadowColor: '#0F172A',
            shadowOpacity: 0.12,
            shadowRadius: 14,
            shadowOffset: { width: 0, height: 6 },
            elevation: 4,
          }}
        >
          {/* Encabezado */}
          <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 4 }}>
            <TouchableOpacity
              onPress={() => setView((v) => (v === 'days' ? 'months' : 'days'))}
              accessibilityRole="button"
              accessibilityLabel={view === 'days' ? 'Elegir mes y año' : 'Volver a los días'}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 4, height: 40, paddingHorizontal: 6, borderRadius: 10 }}
            >
              <Text style={{ color: theme.text.primary, fontSize: 16, fontWeight: '700' }}>
                {view === 'days' ? `${MESES[cursor.month]![0]!.toUpperCase()}${MESES[cursor.month]!.slice(1)} ${cursor.year}` : cursor.year}
              </Text>
              <View style={{ transform: [{ rotate: view === 'days' ? '0deg' : '180deg' }] }}>
                <ChevronIcon dir="down" size={16} color={theme.text.muted} />
              </View>
            </TouchableOpacity>
            <View style={{ flex: 1 }} />
            {navBtn('left', canPrev, () => setCursor(prev))}
            {navBtn('right', canNext, () => setCursor(next))}
          </View>

          {view === 'days' ? (
            <>
              <View style={{ flexDirection: 'row' }}>
                {DIAS_SEMANA.map((d, i) => (
                  <Text key={i} style={{ flex: 1, textAlign: 'center', fontSize: 11.5, fontWeight: '700', color: i >= 5 ? theme.brand.ink : theme.text.muted, paddingVertical: 4 }}>
                    {d}
                  </Text>
                ))}
              </View>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
                {monthGrid(cursor.year, cursor.month).map((c) => {
                  const isSel = c.ymd === selected
                  const isToday = c.ymd === today
                  const allowed = isYmdInRange(c.ymd, min, max)
                  return (
                    <View key={c.ymd} style={{ width: `${100 / 7}%`, alignItems: 'center', paddingVertical: 1 }}>
                      <TouchableOpacity
                        onPress={() => pick(c.ymd)}
                        disabled={!allowed}
                        accessibilityRole="button"
                        accessibilityLabel={formatYmdLong(c.ymd)}
                        accessibilityState={{ selected: isSel, disabled: !allowed }}
                        style={{
                          width: CELL,
                          height: CELL,
                          borderRadius: CELL / 2,
                          alignItems: 'center',
                          justifyContent: 'center',
                          backgroundColor: isSel ? theme.brand.solid : 'transparent',
                          borderWidth: isToday && !isSel ? 1.5 : 0,
                          borderColor: theme.brand.solid,
                          opacity: allowed ? 1 : 0.3,
                        }}
                      >
                        <Text
                          style={{
                            fontSize: 15,
                            fontVariant: ['tabular-nums'],
                            fontWeight: isSel || isToday ? '700' : '400',
                            color: isSel ? theme.text.onBrand : isToday ? theme.brand.ink : c.inMonth ? theme.text.primary : theme.text.muted,
                          }}
                        >
                          {c.day}
                        </Text>
                      </TouchableOpacity>
                    </View>
                  )
                })}
              </View>
            </>
          ) : (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', paddingVertical: 4 }}>
              {MESES_CORTOS.map((m, i) => {
                const p = parseYmd(selected)
                const on = p?.year === cursor.year && p.month === i
                const allowed = monthAllowed(cursor.year, i)
                return (
                  <View key={m} style={{ width: '33.33%', padding: 4 }}>
                    <TouchableOpacity
                      onPress={() => {
                        setCursor((c) => ({ ...c, month: i }))
                        setView('days')
                      }}
                      disabled={!allowed}
                      accessibilityRole="button"
                      accessibilityLabel={`${MESES[i]} ${cursor.year}`}
                      style={{ height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? theme.brand.solid : theme.background.muted, opacity: allowed ? 1 : 0.3 }}
                    >
                      <Text style={{ color: on ? theme.text.onBrand : theme.text.primary, fontWeight: '600', fontSize: 14, textTransform: 'capitalize' }}>{m}</Text>
                    </TouchableOpacity>
                  </View>
                )
              })}
            </View>
          )}

          {/* Atajos */}
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 8, paddingTop: 10, borderTopWidth: 1, borderTopColor: theme.border.default }}>
            {shortcuts.map((s) => {
              const on = s.ymd === selected
              return (
                <TouchableOpacity
                  key={s.label}
                  onPress={() => pick(s.ymd)}
                  accessibilityRole="button"
                  style={{ height: 34, paddingHorizontal: 14, borderRadius: 17, justifyContent: 'center', backgroundColor: on ? theme.brand.solid : theme.brand.subtle }}
                >
                  <Text style={{ color: on ? theme.text.onBrand : theme.brand.ink, fontWeight: '700', fontSize: 13 }}>{s.label}</Text>
                </TouchableOpacity>
              )
            })}
            <View style={{ flex: 1 }} />
            <TouchableOpacity onPress={() => setOpen(false)} accessibilityRole="button" style={{ height: 34, paddingHorizontal: 12, justifyContent: 'center' }}>
              <Text style={{ color: theme.text.secondary, fontWeight: '600', fontSize: 13 }}>Cerrar</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}
    </View>
  )
}
