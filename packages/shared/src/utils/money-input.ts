/**
 * Máscara de los campos de dinero (GF-022), compartida por web y mobile.
 *
 * El campo guarda el texto TAL COMO SE VE (`1.550,5`) y recién se convierte a
 * número al enviar, con `parseMoneyInput`. Formato es-AR: punto para miles,
 * coma para decimales, igual que el resto de los importes de la app.
 *
 * El punto es ambiguo: en la pantalla es separador de miles, pero muchos
 * teclados numéricos solo tienen punto para los decimales. La regla:
 *  - si hay una coma, la coma es el decimal y todos los puntos son de miles;
 *  - mientras se tipea, el punto recién tecleado es el decimal (muchos
 *    teclados numéricos no tienen coma);
 *  - sin texto anterior (algo pegado), un punto final o un único punto que no
 *    va seguido de exactamente tres dígitos (`1550.5`) es decimal;
 *  - en cualquier otro caso los puntos son de miles (`1.550.000`).
 */

/** Signo con el que se identifica cada moneda delante del importe. */
export const CURRENCY_SYMBOLS: Record<string, string> = {
  USD: 'US$',
  ARS: '$',
  EUR: '€',
}

export function currencySymbol(currency: string | null | undefined): string {
  if (!currency) return '$'
  return CURRENCY_SYMBOLS[currency.toUpperCase()] ?? currency.toUpperCase()
}

const dotsIn = (t: string) => t.split('.').length - 1

/**
 * Separa el texto en parte entera y decimal según las reglas de arriba.
 * `prev` es lo que mostraba el campo antes de esta tecla: si se pasa, solo el
 * punto RECIÉN tecleado puede ser decimal (así borrar o sumar un dígito a
 * `1.550` no lo convierte en `1,55`).
 */
function splitParts(raw: string, prev?: string): { int: string; dec: string | null } {
  const text = raw.replace(/[^\d.,]/g, '')
  const comma = text.indexOf(',')
  if (comma !== -1) {
    return {
      int: text.slice(0, comma).replace(/\D/g, ''),
      dec: text.slice(comma + 1).replace(/\D/g, ''),
    }
  }
  const asDecimalAt = (i: number) => ({
    int: text.slice(0, i).replace(/\D/g, ''),
    dec: text.slice(i + 1).replace(/\D/g, ''),
  })
  const before = prev?.replace(/[^\d.,]/g, '')
  // Una sola tecla: solo el punto recién tecleado puede ser decimal. Si entraron
  // varios caracteres juntos (pegar, autocompletar) se usan las reglas de pegado.
  if (before !== undefined && text.length - before.length <= 1) {
    if (dotsIn(text) > dotsIn(before)) {
      let i = 0
      while (i < before.length && text[i] === before[i]) i++
      if (text[i] === '.') return asDecimalAt(i)
    }
    return { int: text.replace(/\D/g, ''), dec: null }
  }
  if (text.endsWith('.')) return asDecimalAt(text.length - 1)
  if (dotsIn(text) === 1) {
    const i = text.indexOf('.')
    if (text.length - i - 1 !== 3) return asDecimalAt(i)
  }
  return { int: text.replace(/\D/g, ''), dec: null }
}

/** Agrupa una parte entera de a tres con punto: `1550000` → `1.550.000`. */
function groupThousands(int: string): string {
  const clean = int.replace(/^0+(?=\d)/, '')
  return clean.replace(/\B(?=(\d{3})+(?!\d))/g, '.')
}

/**
 * Da formato a lo que el usuario va tecleando. Devuelve '' si no hay dígitos.
 * Pasá `prev` (el texto anterior del campo) cuando se usa en un onChange.
 * `maxDecimals` corta lo que sobra (2 para comisiones; más para precios de
 * cripto que cotizan en fracciones de centavo).
 */
export function formatMoneyInput(raw: string, maxDecimals = 2, prev?: string): string {
  const { int, dec } = splitParts(raw, prev)
  if (int === '' && dec === null) return ''
  const intPart = groupThousands(int === '' ? '0' : int)
  if (dec === null || maxDecimals <= 0) return intPart
  return `${intPart},${dec.slice(0, maxDecimals)}`
}

/** Texto de la máscara → número. `null` si está vacío o no es un número. */
export function parseMoneyInput(display: string | null | undefined): number | null {
  if (!display) return null
  const { int, dec } = splitParts(display)
  if (int === '' && !dec) return null
  const n = Number(`${int || '0'}.${dec || '0'}`)
  return Number.isFinite(n) ? n : null
}

/** Número → texto de la máscara, para precargar un campo (`1550.5` → `1.550,5`). */
export function toMoneyInput(value: number | null | undefined, maxDecimals = 2): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return ''
  const fixed = value.toFixed(Math.max(0, maxDecimals))
  const [int = '0', dec = ''] = fixed.split('.')
  const trimmed = dec.replace(/0+$/, '')
  return trimmed ? `${groupThousands(int)},${trimmed}` : groupThousands(int)
}

/**
 * Cuántos dígitos hay antes de la posición `caret` de un texto. Sirve para
 * devolver el cursor al mismo dígito después de reformatear (los puntos de
 * miles aparecen y desaparecen y, si no, el cursor salta al final).
 */
export function digitsBefore(text: string, caret: number): number {
  return text.slice(0, caret).replace(/[^\d,]/g, '').length
}

/** Posición en `text` justo después del dígito número `count` (inversa de `digitsBefore`). */
export function caretAfterDigits(text: string, count: number): number {
  if (count <= 0) return 0
  let seen = 0
  for (let i = 0; i < text.length; i++) {
    if (/[\d,]/.test(text.charAt(i))) seen++
    if (seen === count) return i + 1
  }
  return text.length
}
