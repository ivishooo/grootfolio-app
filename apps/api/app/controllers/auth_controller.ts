/**
 * AuthController. Expone `register` (GF-206), `login` (GF-207), `refresh` y
 * `logout` (GF-208), y `me` (GF-209).
 */
import type { HttpContext } from '@adonisjs/core/http'
import { DateTime } from 'luxon'
import User from '#models/user'
import {
  forgotPasswordValidator,
  loginValidator,
  refreshValidator,
  registerValidator,
} from '#validators/auth'
import { requestPasswordReset } from '#services/auth/password_reset_service'
import {
  InvalidRefreshTokenError,
  issueTokenPair,
  revokeRefreshToken,
  rotateRefreshToken,
} from '#services/auth/token_service'

export default class AuthController {
  /**
   * POST /auth/register
   *
   * Crea un usuario y devuelve par de tokens. 409 si el email ya existe.
   */
  async register({ request, response }: HttpContext) {
    const payload = await request.validateUsing(registerValidator)

    const existing = await User.findBy('email', payload.email)
    if (existing) {
      return response.status(409).send({
        code: 'AUTH_EMAIL_TAKEN',
        message: 'Ese email ya esta registrado.',
      })
    }

    const user = await User.create({
      email: payload.email,
      password: payload.password,
      fullName: payload.fullName ?? null,
    })

    const { accessToken, refreshToken } = await issueTokenPair(user)

    return response.status(201).send({
      user: user.serialize(),
      accessToken,
      refreshToken,
    })
  }

  /**
   * POST /auth/login
   *
   * Valida credenciales y devuelve par de tokens. 401 generico ante email
   * inexistente o password incorrecta, para no filtrar que emails existen.
   */
  async login({ request, response }: HttpContext) {
    const payload = await request.validateUsing(loginValidator)

    const user = await User.findBy('email', payload.email)
    const passwordOk = user && (await User.verifyPassword(payload.password, user.password))

    if (!user || !passwordOk) {
      return response.status(401).send({
        code: 'AUTH_INVALID_CREDENTIALS',
        message: 'Email o password incorrectos.',
      })
    }

    // Suspensión (F1). Si venció (suspended_until en el pasado) se auto-reactiva
    // y se deja entrar; si sigue vigente, 403 con el payload para la pantalla
    // "cuenta suspendida". No se emiten tokens en ese caso.
    if (user.status === 'suspended') {
      const until = user.suspendedUntil
      if (until !== null && until <= DateTime.now()) {
        user.status = 'active'
        user.suspendedUntil = null
        user.suspendedReason = null
        user.suspendedAt = null
        user.suspendedBy = null
        await user.save()
      } else {
        return response.status(403).send({
          code: 'ACCOUNT_SUSPENDED',
          message: 'Tu cuenta está suspendida',
          suspendedUntil: until ? until.toISO() : null,
          reason: user.suspendedReason,
        })
      }
    }

    const { accessToken, refreshToken } = await issueTokenPair(user)

    return response.status(200).send({
      user: user.serialize(),
      accessToken,
      refreshToken,
    })
  }

  /**
   * POST /auth/forgot-password (GF-021)
   *
   * «Olvidé mi contraseña». Sin mailer no hay link por email: avisa a los
   * admins para que generen una temporal. Siempre 202 con el mismo mensaje,
   * exista o no el email, para no filtrar qué cuentas hay.
   */
  async forgotPassword({ request, response }: HttpContext) {
    const { email } = await request.validateUsing(forgotPasswordValidator)
    await requestPasswordReset(email)
    return response.status(202).send({
      message:
        'Si el email está registrado, un administrador va a generarte una contraseña temporal.',
    })
  }

  /**
   * POST /auth/refresh
   *
   * Rota el refresh token: revoca el presentado y devuelve un par nuevo. 401 si
   * el token es invalido, expiro o fue reutilizado (en ese caso revoca todas
   * las sesiones del usuario).
   */
  async refresh({ request, response }: HttpContext) {
    const { refreshToken: presented } = await request.validateUsing(refreshValidator)

    try {
      const { accessToken, refreshToken } = await rotateRefreshToken(presented)
      return response.status(200).send({ accessToken, refreshToken })
    } catch (error) {
      if (error instanceof InvalidRefreshTokenError) {
        return response.status(401).send({
          code: 'AUTH_INVALID_REFRESH',
          message: error.message,
        })
      }
      throw error
    }
  }

  /**
   * POST /auth/logout
   *
   * Revoca el refresh token presentado. Idempotente: siempre 204, exista o no
   * el token (no filtra si era valido).
   */
  async logout({ request, response }: HttpContext) {
    const { refreshToken: presented } = await request.validateUsing(refreshValidator)
    await revokeRefreshToken(presented)
    return response.status(204).send(null)
  }

  /**
   * GET /me
   *
   * Devuelve el usuario autenticado. Protegida por el middleware `auth`, que
   * deja el usuario en `ctx.currentUser`.
   */
  async me({ currentUser, response }: HttpContext) {
    return response.status(200).send({ user: currentUser.serialize() })
  }
}
