/**
 * Contraseña temporal para el blanqueo asistido (GF-021). Funciones puras, sin
 * Adonis, para testearlas con `node:test`.
 *
 * El admin se la dicta o se la pasa por chat al usuario, así que tiene que ser
 * fácil de leer en voz alta: sin caracteres que se confunden (0/O, 1/l/I) y
 * partida en grupos. 12 caracteres de un alfabeto de 54 dan ~69 bits, de sobra
 * para una clave que vive hasta el primer ingreso.
 */
import { randomInt } from 'node:crypto'

/** Sin 0, O, o, 1, l, I: se confunden al dictarla. */
export const TEMP_PASSWORD_ALPHABET = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'

/** «groot-» + 3 grupos de 4: `groot-k7Pq-Xm3a-9Hdz`. */
export function generateTemporaryPassword(random: (max: number) => number = randomInt): string {
  const group = () =>
    Array.from({ length: 4 }, () => TEMP_PASSWORD_ALPHABET[random(TEMP_PASSWORD_ALPHABET.length)]).join('')
  return `groot-${group()}-${group()}-${group()}`
}

/** Minutos en los que un segundo pedido no vuelve a notificar a los admins. */
export const RESET_REQUEST_COOLDOWN_MIN = 15

/**
 * `true` si hay que avisar a los admins: no hay pedido abierto, o el último
 * tiene más de `RESET_REQUEST_COOLDOWN_MIN` minutos (el usuario insiste).
 */
export function shouldNotifyResetRequest(lastRequestedAtMs: number | null, nowMs: number): boolean {
  if (lastRequestedAtMs === null) return true
  return nowMs - lastRequestedAtMs >= RESET_REQUEST_COOLDOWN_MIN * 60_000
}
