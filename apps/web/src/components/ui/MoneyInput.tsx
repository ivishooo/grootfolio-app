/**
 * Campo de dinero con máscara (GF-022): signo de la moneda adelante y miles y
 * decimales en formato es-AR mientras se tipea (`US$ 1.550,50`).
 *
 * El valor es el TEXTO formateado; convertilo con `parseMoneyInput` al enviar.
 * Es `type="text"` con `inputMode="decimal"`: un `type="number"` no acepta los
 * puntos de miles y en Firefox deja escribir letras.
 */
import { useLayoutEffect, useRef, type InputHTMLAttributes } from 'react'
import { caretAfterDigits, currencySymbol, digitsBefore, formatMoneyInput } from '@grootfolio/shared/utils'

interface MoneyInputProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'type' | 'inputMode'> {
  value: string
  onChange: (value: string) => void
  /** Moneda del importe: define el signo de adelante (US$, $, €). */
  currency: string
  /** Decimales que se aceptan: 2 para comisiones, más para precios de cripto. */
  maxDecimals?: number
}

export function MoneyInput({ value, onChange, currency, maxDecimals = 2, className = '', ...rest }: MoneyInputProps) {
  const ref = useRef<HTMLInputElement>(null)
  // Dónde dejar el cursor después del próximo render (en cantidad de dígitos).
  const pendingCaret = useRef<number | 'end' | null>(null)
  const symbol = currencySymbol(currency)

  useLayoutEffect(() => {
    const el = ref.current
    const pending = pendingCaret.current
    if (!el || pending === null || document.activeElement !== el) return
    pendingCaret.current = null
    const pos = pending === 'end' ? el.value.length : caretAfterDigits(el.value, pending)
    el.setSelectionRange(pos, pos)
  }, [value])

  return (
    <div className="relative">
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-[15px] font-medium text-ink-3"
      >
        {symbol}
      </span>
      <input
        {...rest}
        ref={ref}
        type="text"
        inputMode="decimal"
        autoComplete="off"
        value={value}
        onChange={(e) => {
          const raw = e.target.value
          const caret = e.target.selectionStart ?? raw.length
          pendingCaret.current = caret >= raw.length ? 'end' : digitsBefore(raw, caret)
          onChange(formatMoneyInput(raw, maxDecimals, value))
        }}
        className={className}
        // El signo ocupa lugar a la izquierda: el padding crece con su largo.
        style={{ paddingLeft: `calc(0.75rem + ${symbol.length + 1}ch)` }}
      />
    </div>
  )
}
