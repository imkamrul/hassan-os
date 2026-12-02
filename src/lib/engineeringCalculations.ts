export type MeasurementSystem = 'imperial' | 'metric'

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100
}

function round3(n: number): number {
  return Math.round((n + Number.EPSILON) * 1000) / 1000
}

export function feetInchesToDecimalFeet(feet: number, inches = 0): number {
  const f = Math.max(0, Number(feet) || 0)
  const i = Math.max(0, Number(inches) || 0)
  return f + i / 12
}

export function feetToMeters(feet: number): number {
  return feet * 0.3048
}

export function metersToFeet(meters: number): number {
  return meters / 0.3048
}

export interface AreaInput {
  unitSystem: MeasurementSystem
  lengthMain: number
  lengthInches?: number
  widthMain: number
  widthInches?: number
}

export interface AreaResult {
  sqFt: number
  sqM: number
  perimeterFt: number
  perimeterM: number
}

/**
 * Unit-flexible surface area calculator supporting Feet+Inches and Meters.
 */
export function calculateSurfaceArea(input: AreaInput): AreaResult {
  let lenFt = 0
  let widFt = 0

  if (input.unitSystem === 'imperial') {
    lenFt = feetInchesToDecimalFeet(input.lengthMain, input.lengthInches)
    widFt = feetInchesToDecimalFeet(input.widthMain, input.widthInches)
  } else {
    lenFt = metersToFeet(Math.max(0, Number(input.lengthMain) || 0))
    widFt = metersToFeet(Math.max(0, Number(input.widthMain) || 0))
  }

  const sqFt = round2(lenFt * widFt)
  const sqM = round2(sqFt * 0.09290304)
  const perimeterFt = round2(2 * (lenFt + widFt))
  const perimeterM = round2(feetToMeters(perimeterFt))

  return { sqFt, sqM, perimeterFt, perimeterM }
}

export interface VolumeInput {
  unitSystem: MeasurementSystem
  lengthMain: number
  lengthInches?: number
  widthMain: number
  widthInches?: number
  thicknessMain: number // inches in imperial, meters in metric
}

export interface VolumeResult {
  cuFt: number
  cuM: number
  brass: number // 1 Brass = 100 Cu.Ft (regional construction unit)
}

/**
 * Computes wet volume for RCC slabs, beams, footings, and excavation.
 * In imperial mode, thicknessMain is treated as inches (e.g. 5" slab).
 * In metric mode, all dimensions are treated as meters.
 */
export function calculateVolume(input: VolumeInput): VolumeResult {
  let cuFt = 0
  let cuM = 0

  if (input.unitSystem === 'imperial') {
    const lenFt = feetInchesToDecimalFeet(input.lengthMain, input.lengthInches)
    const widFt = feetInchesToDecimalFeet(input.widthMain, input.widthInches)
    const thickFt = Math.max(0, Number(input.thicknessMain) || 0) / 12
    cuFt = lenFt * widFt * thickFt
    cuM = cuFt * 0.0283168466
  } else {
    const lenM = Math.max(0, Number(input.lengthMain) || 0)
    const widM = Math.max(0, Number(input.widthMain) || 0)
    const thickM = Math.max(0, Number(input.thicknessMain) || 0)
    cuM = lenM * widM * thickM
    cuFt = cuM * 35.3146667
  }

  return {
    cuFt: round3(cuFt),
    cuM: round3(cuM),
    brass: round3(cuFt / 100),
  }
}

export type ConcreteMixGrade = 'M15 (1:2:4)' | 'M20 (1:1.5:3)' | 'M25 (1:1:2)'

const MIX_PARTS: Record<ConcreteMixGrade, [number, number, number]> = {
  'M15 (1:2:4)': [1, 2, 4],
  'M20 (1:1.5:3)': [1, 1.5, 3],
  'M25 (1:1:2)': [1, 1, 2],
}

export interface ConcreteMixEstimate {
  wetCuM: number
  dryCuM: number
  cementBags50kg: number
  sandCft: number
  aggregateCft: number
}

/**
 * Volumetric dry-to-wet concrete quantity breakdown (no hardcoded prices).
 */
export function estimateConcreteQuantities(
  wetCuM: number,
  grade: ConcreteMixGrade
): ConcreteMixEstimate {
  const safeWet = Math.max(0, Number(wetCuM) || 0)
  const dryCuM = round3(safeWet * 1.54)
  const [c, s, a] = MIX_PARTS[grade]
  const totalParts = c + s + a

  const cementVolCuM = (dryCuM * c) / totalParts
  const cementBags50kg = Math.ceil(cementVolCuM / 0.0347)
  const sandCft = round2(((dryCuM * s) / totalParts) * 35.3146667)
  const aggregateCft = round2(((dryCuM * a) / totalParts) * 35.3146667)

  return {
    wetCuM: round3(safeWet),
    dryCuM,
    cementBags50kg,
    sandCft,
    aggregateCft,
  }
}

export interface BrickworkEstimate {
  wallCuM: number
  estimatedBricksNos: number
  cementBags50kg: number
  sandCft: number
}

/**
 * Estimates red bricks (Assam/standard ~500 bricks per m3) and mortar materials.
 */
export function estimateBrickworkQuantities(params: {
  wallAreaSqFt: number
  thicknessInches: 4.5 | 9
  mortarRatio: '1:4' | '1:6'
}): BrickworkEstimate {
  const areaSqM = Math.max(0, Number(params.wallAreaSqFt) || 0) * 0.09290304
  const thicknessM = params.thicknessInches === 9 ? 0.2286 : 0.1143
  const wallCuM = round3(areaSqM * thicknessM)
  const estimatedBricksNos = Math.ceil(wallCuM * 500)

  // ~28% wet mortar volume, 1.33 dry shrinkage factor
  const dryMortarCuM = wallCuM * 0.28 * 1.33
  const sandPart = params.mortarRatio === '1:4' ? 4 : 6
  const totalParts = 1 + sandPart

  const cementBags50kg = Math.ceil((dryMortarCuM / totalParts) / 0.0347)
  const sandCft = round2(((dryMortarCuM * sandPart) / totalParts) * 35.3146667)

  return {
    wallCuM,
    estimatedBricksNos,
    cementBags50kg,
    sandCft,
  }
}

export interface BoqTotalsInput {
  items: Array<{ quantity: number; unit_price: number }>
  discountAmount?: number
  overheadPct?: number
  profitPct?: number
  taxRate?: number
}

export interface BoqTotalsResult {
  subtotal: number
  discountAmount: number
  afterDiscount: number
  overheadAmount: number
  profitAmount: number
  taxableValue: number
  taxAmount: number
  grandTotal: number
}

/**
 * Computes BOQ estimation summary with Overheads, Contractor Profit & GST.
 */
export function computeBoqTotals(input: BoqTotalsInput): BoqTotalsResult {
  const subtotal = round2(
    input.items.reduce(
      (sum, item) => sum + Math.max(0, item.quantity || 0) * Math.max(0, item.unit_price || 0),
      0
    )
  )
  const rawDiscount = Math.max(0, Number(input.discountAmount) || 0)
  const discountAmount = Math.min(subtotal, round2(rawDiscount))
  const afterDiscount = round2(Math.max(0, subtotal - discountAmount))

  const overheadAmount = round2((afterDiscount * Math.max(0, Number(input.overheadPct) || 0)) / 100)
  const profitAmount = round2((afterDiscount * Math.max(0, Number(input.profitPct) || 0)) / 100)
  const taxableValue = round2(afterDiscount + overheadAmount + profitAmount)
  const taxAmount = round2((taxableValue * Math.max(0, Number(input.taxRate) || 0)) / 100)
  const grandTotal = round2(taxableValue + taxAmount)

  return {
    subtotal,
    discountAmount,
    afterDiscount,
    overheadAmount,
    profitAmount,
    taxableValue,
    taxAmount,
    grandTotal,
  }
}
