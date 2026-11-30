import { describe, expect, it } from 'vitest'
import {
  caretAfterDigits,
  currencySymbol,
  digitsBefore,
  formatMoneyInput,
  parseMoneyInput,
  toMoneyInput,
} from './money-input'

describe('máscara de dinero (GF-022)', () => {
  it('agrupa miles con punto mientras se tipea', () => {
    expect(formatMoneyInput('1')).toBe('1')
    expect(formatMoneyInput('1550')).toBe('1.550')
    // Sumar o borrar un dígito sobre «1.550» no lo vuelve decimal.
    expect(formatMoneyInput('1.5500', 2, '1.550')).toBe('15.500')
    expect(formatMoneyInput('1.55', 2, '1.550')).toBe('155')
    expect(formatMoneyInput('1550000')).toBe('1.550.000')
  })

  it('la coma es siempre el decimal', () => {
    expect(formatMoneyInput('1.550,')).toBe('1.550,')
    expect(formatMoneyInput('1.550,5')).toBe('1.550,5')
    expect(formatMoneyInput('1.550,555')).toBe('1.550,55')
    expect(formatMoneyInput('0,00001234', 8)).toBe('0,00001234')
  })

  it('el punto recién tecleado se toma como decimal', () => {
    expect(formatMoneyInput('1.550.', 2, '1.550')).toBe('1.550,')
    expect(formatMoneyInput('15.5', 2, '155')).toBe('15,5')
    expect(formatMoneyInput('1.550.')).toBe('1.550,')
    expect(formatMoneyInput('1550.5')).toBe('1.550,5')
    expect(formatMoneyInput('.')).toBe('0,')
    // Pegado sobre el campo vacío: se lee como número suelto.
    expect(formatMoneyInput('1550.5', 2, '')).toBe('1.550,5')
    expect(formatMoneyInput('1.550.000', 2, '')).toBe('1.550.000')
  })

  it('ignora letras y ceros a la izquierda', () => {
    expect(formatMoneyInput('US$ 12a3')).toBe('123')
    expect(formatMoneyInput('0012')).toBe('12')
    expect(formatMoneyInput('')).toBe('')
  })

  it('convierte el texto a número', () => {
    expect(parseMoneyInput('1.550,5')).toBe(1550.5)
    expect(parseMoneyInput('1.550.000')).toBe(1550000)
    expect(parseMoneyInput('0,')).toBe(0)
    expect(parseMoneyInput('')).toBeNull()
    expect(parseMoneyInput(formatMoneyInput('58099.12'))).toBe(58099.12)
  })

  it('precarga un número con la máscara', () => {
    expect(toMoneyInput(1550)).toBe('1.550')
    expect(toMoneyInput(1550.5)).toBe('1.550,5')
    expect(toMoneyInput(0.00001234, 8)).toBe('0,00001234')
    expect(toMoneyInput(1500, 0)).toBe('1.500')
    expect(toMoneyInput(null)).toBe('')
  })

  it('signo de cada moneda', () => {
    expect(currencySymbol('USD')).toBe('US$')
    expect(currencySymbol('ars')).toBe('$')
    expect(currencySymbol('EUR')).toBe('€')
  })

  it('mantiene el cursor sobre el mismo dígito al reformatear', () => {
    // «1550|0» → «15.500»: el cursor queda después del 4.º dígito.
    const before = digitsBefore('15500', 4)
    expect(caretAfterDigits('15.500', before)).toBe(5)
  })
})
