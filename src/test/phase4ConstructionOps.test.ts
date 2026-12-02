import { describe, expect, it } from 'vitest'
import {
  calculateSurfaceArea,
  calculateVolume,
  computeBoqTotals,
  estimateBrickworkQuantities,
  estimateConcreteQuantities,
  feetInchesToDecimalFeet,
} from '../lib/engineeringCalculations'

describe('Phase 4: Unit-Flexible Engineering Calculators (Metric & Imperial)', () => {
  it('converts feet + inches accurately and computes dual Sq.Ft / Sq.M areas', () => {
    expect(feetInchesToDecimalFeet(10, 6)).toBeCloseTo(10.5, 4)

    const imperial = calculateSurfaceArea({
      unitSystem: 'imperial',
      lengthMain: 12,
      lengthInches: 6,
      widthMain: 10,
      widthInches: 0,
    })
    expect(imperial.sqFt).toBe(125)
    expect(imperial.sqM).toBeCloseTo(11.61, 2)

    const metric = calculateSurfaceArea({
      unitSystem: 'metric',
      lengthMain: 5,
      widthMain: 4,
    })
    expect(metric.sqM).toBe(20)
    expect(metric.sqFt).toBeCloseTo(215.28, 2)
  })

  it('computes wet concrete volumes (Imperial inches thickness & Metric) plus dry mix quantities', () => {
    const slab = calculateVolume({
      unitSystem: 'imperial',
      lengthMain: 20,
      widthMain: 15,
      thicknessMain: 6, // 6 inches = 0.5 ft -> 150 cu.ft -> 1.5 brass
    })
    expect(slab.cuFt).toBe(150)
    expect(slab.brass).toBe(1.5)
    expect(slab.cuM).toBeCloseTo(4.248, 2)

    const mix = estimateConcreteQuantities(slab.cuM, 'M20 (1:1.5:3)')
    expect(mix.dryCuM).toBeCloseTo(6.542, 2)
    expect(mix.cementBags50kg).toBeGreaterThan(30)
    expect(mix.sandCft).toBeGreaterThan(50)
    expect(mix.aggregateCft).toBeCloseTo(mix.sandCft * 2, 0)
  })

  it('estimates brickwork counts and mortar bags from wall area', () => {
    const wall = estimateBrickworkQuantities({
      wallAreaSqFt: 100,
      thicknessInches: 9,
      mortarRatio: '1:6',
    })
    expect(wall.wallCuM).toBeGreaterThan(2)
    expect(wall.estimatedBricksNos).toBeGreaterThan(1000)
    expect(wall.cementBags50kg).toBeGreaterThan(0)
  })
})

describe('Phase 4: BOQ Estimation Totals (Discount, Overheads, Profit & GST)', () => {
  it('computes composite BOQ totals accurately without hardcoded unit rates', () => {
    const totals = computeBoqTotals({
      items: [
        { quantity: 1000, unit_price: 200 },
        { quantity: 50, unit_price: 1000 },
      ],
      discountAmount: 10000, // 250,000 - 10,000 = 240,000
      overheadPct: 5, // 12,000
      profitPct: 10, // 24,000 -> taxable = 276,000
      taxRate: 18, // 49,680 -> grandTotal = 325,680
    })

    expect(totals.subtotal).toBe(250000)
    expect(totals.afterDiscount).toBe(240000)
    expect(totals.overheadAmount).toBe(12000)
    expect(totals.profitAmount).toBe(24000)
    expect(totals.taxableValue).toBe(276000)
    expect(totals.taxAmount).toBe(49680)
    expect(totals.grandTotal).toBe(325680)
  })
})
