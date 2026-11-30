/**
 * Modelo Notification (F1). Notificación in-app por usuario (campanita).
 * Tabla creada en `0007_create_notifications.ts`.
 */
import type { DateTime } from 'luxon'
import { BaseModel, column } from '@adonisjs/lucid/orm'

/**
 * Tipos de notificación. `admin.password_reset` (GF-021) le llega a cada admin
 * cuando un usuario pide blanquear la contraseña desde el login.
 */
export type NotificationType =
  | 'content.published'
  | 'profile.moderated'
  | 'account.suspended'
  | 'admin.password_reset'

export default class Notification extends BaseModel {
  static table = 'notifications'

  @column({ isPrimary: true })
  declare id: string

  @column({ columnName: 'user_id' })
  declare userId: string

  @column()
  declare type: NotificationType

  @column()
  declare title: string

  @column()
  declare body: string | null

  @column()
  declare data: Record<string, unknown> | null

  @column.dateTime({ columnName: 'read_at' })
  declare readAt: DateTime | null

  @column.dateTime({ autoCreate: true, columnName: 'created_at' })
  declare createdAt: DateTime
}
