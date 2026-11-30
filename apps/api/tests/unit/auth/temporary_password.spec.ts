/**
 * Contraseña temporal y cooldown del pedido de blanqueo (GF-021).
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  RESET_REQUEST_COOLDOWN_MIN,
  TEMP_PASSWORD_ALPHABET,
  generateTemporaryPassword,
  shouldNotifyResetRequest,
} from '../../../app/services/auth/temporary_password.js'

test('generateTemporaryPassword arma groot-xxxx-xxxx-xxxx', () => {
  const pwd = generateTemporaryPassword()
  assert.match(pwd, /^groot-[A-Za-z2-9]{4}-[A-Za-z2-9]{4}-[A-Za-z2-9]{4}$/)
  assert.ok(pwd.length >= 8, 'cumple el mínimo del validator')
})

test('generateTemporaryPassword no usa caracteres que se confunden al dictarla', () => {
  for (const c of '0O1lIo') assert.ok(!TEMP_PASSWORD_ALPHABET.includes(c), `no incluye ${c}`)
  const pwd = generateTemporaryPassword().slice('groot-'.length)
  assert.doesNotMatch(pwd, /[0O1lIo]/)
})

test('generateTemporaryPassword usa la fuente de azar que recibe', () => {
  assert.equal(generateTemporaryPassword(() => 0), 'groot-aaaa-aaaa-aaaa')
})

test('shouldNotifyResetRequest avisa la primera vez y después respeta el cooldown', () => {
  const now = Date.UTC(2026, 10, 30, 12)
  assert.equal(shouldNotifyResetRequest(null, now), true)
  assert.equal(shouldNotifyResetRequest(now - 60_000, now), false)
  assert.equal(shouldNotifyResetRequest(now - RESET_REQUEST_COOLDOWN_MIN * 60_000, now), true)
})
