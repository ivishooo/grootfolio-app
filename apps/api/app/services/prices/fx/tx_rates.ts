/**
 * Tasa de cambio a USD de cada transaccion, segun su `priceCurrency` y la FECHA
 * en que se opero.
 *
 * Por que la fecha y no la tasa de hoy (fix 2026-10): la base de costo es lo que
 * el usuario efectivamente pago. Convertir una compra de hace dos años al dolar
 * de hoy no mide rentabilidad, mide devaluacion — y encima daba numeros
 * distintos segun la pantalla, porque Reportes (GF-250) ya usaba la tasa de la
 * fecha mientras Dashboard y Activos usaban la actual: la misma compra de 100
 * EUR valia US$ 105,24 en una y US$ 111,88 en la otra. Este modulo es la unica
 * fuente de esa conversion para los tres endpoints.
 *
 * `approx` marca las tasas que no son historicas de verdad: `getRateToUsdAt`
 * degrada a la tasa actual para ARS y para las monedas que Frankfurter no
 * cubre. Reportes lo expone como `usdApprox` en el ledger.
 *
 * Divisas (ADR-0007): una compra de dolares (o de pesos como divisa) pagada en
 * pesos se convierte al dolar BNA de esa fecha, la misma fuente con la que se
 * valua hoy. Con el CCL, comprar US$ 100 en el banco aparecia como ganancia o
 * perdida solo por la brecha entre los dos dolares. El resto de los activos
 * sigue con `FX_ARS_SOURCE` (ADR-0005).
 */
import logger from '@adonisjs/core/services/logger'
import type Transaction from '#models/transaction'
import type { Holding } from '@grootfolio/shared/types'
import { getRateToUsd, getRateToUsdAt, type FxOptions } from './fx_service.js'

export interface TxRates {
  /** rateToUsd por id de transaccion. */
  rateByTx: Map<string, number>
  /** true cuando la tasa no es la historica real sino la actual. */
  approxByTx: Map<string, boolean>
  /** Helper listo para inyectar en los services puros. */
  rateFor: (tx: Transaction) => number
  /**
   * Tasa para medir rendimiento (holdings, portafolio, realizado). Igual a
   * `rateFor` salvo en las divisas pagadas en otra moneda (GF-022): ahí el
   * costo se pasa a USD con el dólar BNA de HOY, así la ganancia queda medida
   * en la moneda con la que se pagó. Comprar US$ 10.000 a $1.550 con el BNA a
   * $1.605 rinde +3,5% (lo que ganaron tus pesos), no −1% (que era comparar
   * lo pagado contra el BNA de ese día). El ledger sigue con `rateByTx`.
   */
  pnlRateFor: (tx: Transaction) => number
}

/** Divisa comprada con otra moneda: su rendimiento se mide en la moneda de pago. */
function measuredInPaymentCurrency(tx: Transaction): boolean {
  return tx.asset?.type === 'currency' && tx.priceCurrency !== tx.asset.currency
}

/** Fuente de FX de la transaccion: BNA si el activo es una divisa. */
function fxOptionsFor(tx: Transaction): FxOptions | undefined {
  // `asset` viene precargado en todos los callers; si faltara, default.
  return tx.asset?.type === 'currency' ? { ars: 'bna' } : undefined
}

/** Clave de cache: misma moneda, fecha y fuente comparten la consulta. */
function keyFor(tx: Transaction): string {
  const date = tx.purchasedAt.toISODate() ?? ''
  const fuente = fxOptionsFor(tx)?.ars ?? 'default'
  return `${tx.priceCurrency}@${date}#${fuente}`
}

export async function resolveTxRates(transactions: Transaction[]): Promise<TxRates> {
  // Cacheamos por (moneda, fecha): varias transacciones del mismo dia y moneda
  // comparten una sola consulta de FX.
  const byKey = new Map<string, { rate: number; approx: boolean }>()
  for (const tx of transactions) {
    if (tx.priceCurrency === 'USD') continue
    const date = tx.purchasedAt.toISODate() ?? ''
    const key = keyFor(tx)
    if (byKey.has(key)) continue
    const resolved = await getRateToUsdAt(tx.priceCurrency, date, fxOptionsFor(tx))
    if (resolved === null) {
      // Sin ninguna tasa: tomar el importe como si fuera USD es inventar plata,
      // pero es lo unico que podemos hacer sin romper el portafolio entero.
      // El validator limita priceCurrency a las monedas soportadas, asi que
      // esto solo se alcanza con datos viejos o cargados por API directa.
      logger.warn(
        { currency: tx.priceCurrency, date },
        'Sin tasa de cambio para la transaccion; se valua 1:1 contra el dolar'
      )
    }
    byKey.set(key, resolved ?? { rate: 1, approx: true })
  }

  const rateByTx = new Map<string, number>()
  const approxByTx = new Map<string, boolean>()
  for (const tx of transactions) {
    if (tx.priceCurrency === 'USD') {
      rateByTx.set(tx.id, 1)
      approxByTx.set(tx.id, false)
      continue
    }
    const resolved = byKey.get(keyFor(tx)) ?? { rate: 1, approx: true }
    rateByTx.set(tx.id, resolved.rate)
    approxByTx.set(tx.id, resolved.approx)
  }

  // Tasa de hoy por moneda de pago, solo para las divisas (BNA, ADR-0007).
  const currentByCurrency = new Map<string, number>()
  for (const tx of transactions) {
    if (tx.priceCurrency === 'USD' || !measuredInPaymentCurrency(tx)) continue
    if (currentByCurrency.has(tx.priceCurrency)) continue
    const current = await getRateToUsd(tx.priceCurrency, { ars: 'bna' })
    if (current !== null) currentByCurrency.set(tx.priceCurrency, current)
  }

  const rateFor = (tx: Transaction) => rateByTx.get(tx.id) ?? 1
  const pnlRateFor = (tx: Transaction) =>
    (measuredInPaymentCurrency(tx) ? currentByCurrency.get(tx.priceCurrency) : undefined) ??
    rateFor(tx)

  return { rateByTx, approxByTx, rateFor, pnlRateFor }
}

/**
 * `rateToUsd` de la moneda de pago de cada holding con vista nativa (GF-022),
 * con la misma fuente con la que se valúa: BNA para las divisas (ADR-0007), la
 * de `FX_ARS_SOURCE` para el resto (un CEDEAR se pasó a USD con esa, así que
 * con la misma se recupera su precio en pesos).
 */
export async function resolveNativeRates(
  holdings: Holding[]
): Promise<(h: Holding) => number | null> {
  const keyOf = (h: Holding) => `${h.native?.currency}#${h.asset.type === 'currency' ? 'bna' : 'default'}`
  const rates = new Map<string, number | null>()
  for (const h of holdings) {
    if (!h.native) continue
    const key = keyOf(h)
    if (rates.has(key)) continue
    const opts: FxOptions | undefined = h.asset.type === 'currency' ? { ars: 'bna' } : undefined
    rates.set(key, await getRateToUsd(h.native.currency, opts))
  }
  return (h) => (h.native ? (rates.get(keyOf(h)) ?? null) : null)
}
