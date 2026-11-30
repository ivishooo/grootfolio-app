/**
 * portfolio_service (GF-214). Combina holdings agregados con precios actuales
 * para producir el `PortfolioSummary` completo que consume el frontend.
 *
 * Funcion pura: recibe holdings (de aggregateHoldings) y un mapa de precios
 * (de getPrices), no toca DB ni red. El controller orquesta las llamadas a
 * los services de holdings y de precios y le pasa los resultados aca.
 *
 * Reglas de agregacion:
 *  - Cada holding se enriquece con currentPrice/value/pnl/pnlPercent. Si el
 *    activo no tiene precio (unsupported), queda con currentPrice=0 y demas
 *    en 0 (mismo placeholder que devuelve /holdings).
 *  - Moneda base USD: el avgPrice (costo) viene en la moneda nativa del activo,
 *    asi que se convierte a USD con el FX actual (`fxRates`, rateToUsd por
 *    moneda) antes de calcular invested/pnl. Sin tasa para una moneda no-USD el
 *    holding queda unsupported (no podemos valuar el costo de forma coherente).
 *  - totalValue, pnlAbsolute, pnlPercent solo cuentan holdings con precio.
 *    Incluir los unsupported inflaria pnlAbsolute en negativo (te diria que
 *    perdiste todo lo invertido en lo no cotizable, lo cual es una mentira
 *    peor que omitirlo).
 *  - bestAsset = activo con mayor pnlPercent entre los priceados. Null si no
 *    hay holdings priceados.
 *  - distribution agrupa value por type; types sin valor positivo se omiten.
 *  - dayChangePercent (GF-019): cada holding toma la variacion del dia de su
 *    precio; la de la cartera se pondera por valor (`portfolioDayChange`).
 *  - monthlyReturn queda [] en esta version; requiere precios historicos
 *    (story GF-246, bloqueada por GF-220).
 */
import type { AssetType, Holding, PortfolioSummary } from '@grootfolio/shared/types'
import type { PriceResult } from '#services/prices/price_service'
import { portfolioDayChange } from '../prices/day_change.js'

/**
 * Completa la vista en moneda de pago (GF-022): el precio de hoy en USD se pasa
 * a esa moneda con `rateToUsd` (la misma fuente con la que se valuó: BNA para
 * divisas, la de siempre para un CEDEAR, así se recupera su precio en pesos).
 */
function withNative(h: Holding, currentPrice: number, rateToUsd: number | null): Holding['native'] {
  if (!h.native) return null
  if (currentPrice <= 0 || !rateToUsd || rateToUsd <= 0) {
    return { ...h.native, currentPrice: 0, value: 0, pnl: 0, pnlPercent: null }
  }
  const nativePrice = currentPrice / rateToUsd
  const value = nativePrice * h.quantity
  const pnl = value - h.native.invested
  const pnlPercent = h.native.invested > 0 ? (pnl / h.native.invested) * 100 : null
  return { ...h.native, currentPrice: nativePrice, value, pnl, pnlPercent }
}

/**
 * @param nativeRateFor `rateToUsd` de la moneda de pago de cada holding (ver
 *   `resolveNativeRates`); sin él, la vista en moneda de pago queda sin precio.
 */
export function aggregatePortfolio(
  rawHoldings: Holding[],
  prices: Record<string, PriceResult>,
  nativeRateFor: (h: Holding) => number | null = () => null
): PortfolioSummary {
  const holdings: Holding[] = rawHoldings.map((h) => {
    const priceInfo = prices[h.asset.symbol.toUpperCase()]
    const currentPrice = priceInfo?.price ?? 0
    // avgPrice ya viene en USD base: la normalización por priceCurrency se hace
    // en aggregateHoldings. currentPrice también está en USD (price_service).
    // Solo comparamos ambos en USD, sin re-convertir por moneda del activo.
    if (currentPrice <= 0) {
      // Sin cotizacion no se puede afirmar nada sobre la rentabilidad: null, no 0.
      return {
        ...h,
        currentPrice: 0,
        value: 0,
        pnl: 0,
        pnlPercent: null,
        dayChangePercent: null,
        native: withNative(h, 0, null),
      }
    }
    const invested = h.avgPrice * h.quantity
    const value = currentPrice * h.quantity
    const pnl = value - invested
    // Sin base de costo la division no tiene sentido (seria infinito, no cero).
    const pnlPercent = invested > 0 ? (pnl / invested) * 100 : null
    const dayChangePercent = priceInfo?.dayChangePct ?? null
    const native = withNative(h, currentPrice, h.native ? nativeRateFor(h) : null)
    return { ...h, currentPrice, value, pnl, pnlPercent, dayChangePercent, native }
  })

  const priced = holdings.filter((h) => h.currentPrice > 0)
  const totalValue = priced.reduce((s, h) => s + h.value, 0)
  const totalInvested = priced.reduce((s, h) => s + h.quantity * h.avgPrice, 0)
  const pnlAbsolute = totalValue - totalInvested
  const pnlPercent = totalInvested > 0 ? (pnlAbsolute / totalInvested) * 100 : null

  let bestHolding: Holding | null = null
  for (const h of priced) {
    // Los holdings sin rentabilidad calculable no compiten por el primer puesto.
    if (h.pnlPercent === null) continue
    if (!bestHolding || h.pnlPercent > (bestHolding.pnlPercent ?? Number.NEGATIVE_INFINITY)) bestHolding = h
  }
  const bestAsset: PortfolioSummary['bestAsset'] = bestHolding
    ? { ...bestHolding.asset, pnlPercent: bestHolding.pnlPercent }
    : null

  const byType = new Map<AssetType, number>()
  for (const h of holdings) {
    if (h.value <= 0) continue
    byType.set(h.asset.type, (byType.get(h.asset.type) ?? 0) + h.value)
  }
  const distribution = Array.from(byType, ([type, value]) => ({ type, value }))

  return {
    totalValue,
    pnlAbsolute,
    pnlPercent,
    dayChangePercent: portfolioDayChange(priced),
    bestAsset,
    distribution,
    monthlyReturn: [],
    holdings,
  }
}
