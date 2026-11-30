/**
 * TransactionsController (GF-212). CRUD de transacciones del usuario
 * autenticado (via `ctx.currentUser` del middleware auth).
 *
 * - GET    /transactions      lista las propias (no borradas)
 * - POST   /transactions      crea; resuelve el asset por symbol+type
 *                             (firstOrCreate en asset_catalog)
 * - PATCH  /transactions/:id  edita campos de una propia (GF-249)
 * - DELETE /transactions/:id  soft delete (setea deleted_at)
 * - DELETE /assets/:assetId/transactions  soft-deletea toda la posicion
 *                             del usuario sobre ese activo (GF-249)
 *
 * Owner-scope: toda query filtra por `user_id = currentUser.id`, asi un user
 * nunca ve ni toca transacciones de otro.
 */
import type { HttpContext } from '@adonisjs/core/http'
import { DateTime } from 'luxon'
import type { AssetType } from '@grootfolio/shared/types'
import Asset from '#models/asset'
import Transaction from '#models/transaction'
import { createTransactionValidator, updateTransactionValidator } from '#validators/transaction'
import { cedearMismatch, quoteCurrencyFor, sameCurrencyMismatch } from '#services/assets/cedear_rule'

const PROVIDER_BY_TYPE: Record<AssetType, string> = {
  crypto: 'coingecko',
  stock: 'yahoo',
  bond: 'manual',
  currency: 'frankfurter',
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export default class TransactionsController {
  /**
   * GET /transactions — transacciones propias, mas recientes primero.
   */
  async index({ currentUser, response }: HttpContext) {
    const transactions = await Transaction.query()
      .where('user_id', currentUser.id)
      .whereNull('deleted_at')
      .preload('asset')
      .orderBy('purchased_at', 'desc')

    return response.status(200).send({ transactions: transactions.map((t) => t.serialize()) })
  }

  /**
   * POST /transactions — crea una transaccion. Resuelve el asset por
   * symbol+type (lo crea en el catalogo si no existe).
   */
  async store({ request, response, currentUser }: HttpContext) {
    const payload = await request.validateUsing(createTransactionValidator)

    const purchasedAt = DateTime.fromISO(payload.purchasedAt)
    if (!purchasedAt.isValid) {
      return response.status(422).send({
        code: 'TX_INVALID_DATE',
        message: 'purchasedAt debe ser una fecha ISO 8601 valida.',
      })
    }

    const symbol = payload.symbol.toUpperCase()
    const priceCurrency = (payload.priceCurrency ?? 'USD').toUpperCase()

    const mismatch =
      cedearMismatch(symbol, payload.type, priceCurrency) ??
      sameCurrencyMismatch(symbol, payload.type, priceCurrency)
    if (mismatch) return response.status(422).send(mismatch)

    const asset = await Asset.firstOrCreate(
      { symbol, type: payload.type },
      {
        symbol,
        type: payload.type,
        name: symbol,
        // Un `.BA` cotiza en pesos: marcarlo USD dejaba el catalogo mintiendo
        // cuando el alta no pasaba por el buscador.
        currency: quoteCurrencyFor(symbol, payload.type),
        preferredProvider: PROVIDER_BY_TYPE[payload.type],
      }
    )

    const transaction = await Transaction.create({
      userId: currentUser.id,
      assetId: asset.id,
      kind: payload.kind ?? 'buy',
      quantity: payload.quantity,
      unitPrice: payload.unitPrice,
      fee: payload.fee ?? 0,
      priceCurrency,
      purchasedAt,
      notes: payload.notes ?? null,
    })

    await transaction.load('asset')
    return response.status(201).send({ transaction: transaction.serialize() })
  }

  /**
   * PATCH /transactions/:id — edita una transaccion propia. Solo campos del
   * `updateTransactionValidator` (no symbol/type). 404 si no es del usuario.
   */
  async update({ params, request, response, currentUser }: HttpContext) {
    if (!UUID_RE.test(params.id)) {
      return response.status(404).send({ code: 'TX_NOT_FOUND', message: 'Transaccion no encontrada.' })
    }

    const transaction = await Transaction.query()
      .where('id', params.id)
      .where('user_id', currentUser.id)
      .whereNull('deleted_at')
      .first()

    if (!transaction) {
      return response.status(404).send({ code: 'TX_NOT_FOUND', message: 'Transaccion no encontrada.' })
    }

    const payload = await request.validateUsing(updateTransactionValidator)

    // Misma regla de CEDEARs que en el alta: editar la moneda no puede dejar
    // una accion de Nasdaq con el precio en pesos.
    if (payload.priceCurrency !== undefined) {
      await transaction.load('asset')
      const { symbol, type } = transaction.asset
      const mismatch =
        cedearMismatch(symbol, type, payload.priceCurrency) ??
        sameCurrencyMismatch(symbol, type, payload.priceCurrency)
      if (mismatch) return response.status(422).send(mismatch)
    }

    if (payload.purchasedAt !== undefined) {
      const purchasedAt = DateTime.fromISO(payload.purchasedAt)
      if (!purchasedAt.isValid) {
        return response.status(422).send({
          code: 'TX_INVALID_DATE',
          message: 'purchasedAt debe ser una fecha ISO 8601 valida.',
        })
      }
      transaction.purchasedAt = purchasedAt
    }

    if (payload.kind !== undefined) transaction.kind = payload.kind
    if (payload.quantity !== undefined) transaction.quantity = payload.quantity
    if (payload.unitPrice !== undefined) transaction.unitPrice = payload.unitPrice
    if (payload.fee !== undefined) transaction.fee = payload.fee
    if (payload.priceCurrency !== undefined) transaction.priceCurrency = payload.priceCurrency.toUpperCase()
    if (payload.notes !== undefined) transaction.notes = payload.notes

    await transaction.save()
    await transaction.load('asset')
    return response.status(200).send({ transaction: transaction.serialize() })
  }

  /**
   * DELETE /transactions/:id — soft delete de una transaccion propia.
   * 404 si no existe, no es del usuario, o ya estaba borrada.
   */
  async destroy({ params, response, currentUser }: HttpContext) {
    if (!UUID_RE.test(params.id)) {
      return response.status(404).send({ code: 'TX_NOT_FOUND', message: 'Transaccion no encontrada.' })
    }

    const transaction = await Transaction.query()
      .where('id', params.id)
      .where('user_id', currentUser.id)
      .whereNull('deleted_at')
      .first()

    if (!transaction) {
      return response.status(404).send({ code: 'TX_NOT_FOUND', message: 'Transaccion no encontrada.' })
    }

    transaction.deletedAt = DateTime.now()
    await transaction.save()

    return response.status(204).send(null)
  }

  /**
   * DELETE /assets/:assetId/transactions — soft-deletea toda la posicion del
   * usuario sobre un activo (todas sus transacciones no borradas). 404 si el
   * usuario no tiene ninguna. Owner-scope via user_id.
   */
  async destroyByAsset({ params, response, currentUser }: HttpContext) {
    if (!UUID_RE.test(params.assetId)) {
      return response.status(404).send({ code: 'ASSET_NOT_FOUND', message: 'Activo no encontrado.' })
    }

    const affected = await Transaction.query()
      .where('user_id', currentUser.id)
      .where('asset_id', params.assetId)
      .whereNull('deleted_at')
      .update({ deleted_at: DateTime.now().toSQL() })

    // `update` devuelve el numero de filas afectadas (o [n] segun el driver).
    const count = Array.isArray(affected) ? Number(affected[0] ?? 0) : Number(affected)
    if (!count) {
      return response.status(404).send({ code: 'ASSET_NOT_FOUND', message: 'Activo no encontrado.' })
    }

    return response.status(204).send(null)
  }
}
