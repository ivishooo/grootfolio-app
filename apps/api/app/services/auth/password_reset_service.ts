/**
 * Recuperación de contraseña asistida por un admin (GF-021).
 *
 * No hay mailer (ver `mail_service.ts`), así que el link por email queda para
 * cuando lo haya. Mientras tanto:
 *
 *   1. El usuario toca «¿Olvidaste tu contraseña?» y deja su email.
 *   2. `requestPasswordReset` marca el pedido y notifica a cada admin.
 *   3. Un admin genera una contraseña temporal (`resetToTemporaryPassword`) y se
 *      la hace llegar al usuario por fuera de la app.
 *   4. Al entrar con la temporal, `mustChangePassword` obliga a elegir una nueva.
 */
import { DateTime } from 'luxon'
import logger from '@adonisjs/core/services/logger'
import User from '#models/user'
import Notification from '#models/notification'
import { revokeAllForUser } from '#services/auth/token_service'
import { createNotification, writeAudit } from '#services/admin/admin_actions'
import {
  generateTemporaryPassword,
  shouldNotifyResetRequest,
} from '#services/auth/temporary_password'

const label = (u: User) => u.fullName?.trim() || u.email

/**
 * Registra el pedido y avisa a los admins. No devuelve nada a propósito: el
 * endpoint responde lo mismo exista o no el email, para no filtrar cuentas.
 */
export async function requestPasswordReset(email: string): Promise<void> {
  const user = await User.findBy('email', email)
  if (!user) return

  const last = user.passwordResetRequestedAt?.toMillis() ?? null
  if (!shouldNotifyResetRequest(last, Date.now())) return

  user.passwordResetRequestedAt = DateTime.now()
  await user.save()

  const admins = await User.query().where('role', 'admin').where('status', 'active')
  for (const admin of admins) {
    if (admin.id === user.id) continue
    await createNotification(
      admin.id,
      'admin.password_reset',
      `${label(user)} pidió blanquear su contraseña`,
      'Generale una contraseña temporal desde Usuarios y hacésela llegar. Al entrar, la app le va a pedir que la cambie.',
      { userId: user.id, email: user.email }
    )
  }

  if (admins.length === 0) {
    logger.warn({ userId: user.id }, 'Pedido de blanqueo sin admins activos que lo atiendan')
  }
}

/**
 * Le pone una contraseña temporal a `target`, corta sus sesiones y la devuelve
 * en claro (es la única vez que se ve). Cierra el pedido abierto y marca como
 * leídas las notificaciones de ese pedido en todos los admins.
 */
export async function resetToTemporaryPassword(target: User, actor: User): Promise<string> {
  const temporary = generateTemporaryPassword()
  target.password = temporary // el modelo la hashea en beforeSave
  target.mustChangePassword = true
  target.passwordResetRequestedAt = null
  await target.save()
  await revokeAllForUser(target.id)

  await Notification.query()
    .where('type', 'admin.password_reset')
    .whereNull('read_at')
    .whereRaw("data->>'userId' = ?", [target.id])
    .update({ read_at: DateTime.now().toSQL() })

  await writeAudit({
    actorId: actor.id,
    action: 'user.password_reset',
    targetType: 'user',
    targetId: target.id,
    targetLabel: label(target),
  })

  await createNotification(
    target.id,
    'profile.moderated',
    'Blanquearon tu contraseña',
    'Un administrador te generó una contraseña temporal. Al entrar vas a elegir una nueva.'
  )

  return temporary
}
