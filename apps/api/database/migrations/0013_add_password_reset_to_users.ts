/**
 * Recuperación de contraseña asistida por un admin (GF-021).
 *
 * El proyecto no tiene mailer (ver `mail_service.ts`), así que «olvidé mi
 * contraseña» no puede mandar un link. El flujo es: el usuario lo pide desde el
 * login, los admins reciben una notificación, uno genera una contraseña
 * temporal y se la hace llegar, y al entrar con ella la app obliga a elegir una
 * nueva.
 *
 * - `password_reset_requested_at`: cuándo lo pidió (null = no hay pedido abierto).
 *   Lo usa el panel de Usuarios para mostrar el pedido y para no repetir el
 *   aviso a los admins si el usuario toca el botón varias veces.
 * - `must_change_password`: la contraseña actual la eligió un admin, así que el
 *   usuario la tiene que cambiar antes de seguir.
 */
import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  async up() {
    this.schema.alterTable('users', (t) => {
      t.timestamp('password_reset_requested_at', { useTz: true }).nullable()
      t.boolean('must_change_password').notNullable().defaultTo(false)
    })
  }

  async down() {
    this.schema.alterTable('users', (t) => {
      t.dropColumn('password_reset_requested_at')
      t.dropColumn('must_change_password')
    })
  }
}
