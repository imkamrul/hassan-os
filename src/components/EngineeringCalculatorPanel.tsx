import { useState, useMemo } from 'react'
import { Calculator, ArrowDownCircle } from 'lucide-react'
import {
  calculateSurfaceArea,
  calculateVolume,
  estimateBrickworkQuantities,
  estimateConcreteQuantities,
  type ConcreteMixGrade,
  type MeasurementSystem,
} from '../lib/engineeringCalculations'

interface EngineeringCalculatorPanelProps {
  unitSystem: MeasurementSystem
  onUnitSystemChange: (next: MeasurementSystem) => void
  onInsertToBoq?: (item: {
    category: string
    description: string
    quantity: number
    unit: string
  }) => void
}

type CalcMode = 'area' | 'concrete' | 'brickwork'

export function EngineeringCalculatorPanel({
  unitSystem,
  onUnitSystemChange,
  onInsertToBoq,
}: EngineeringCalculatorPanelProps) {
  const [mode, setMode] = useState<CalcMode>('area')

  // Dimensions
  const [lenMain, setLenMain] = useState('20')
  const [lenIn, setLenIn] = useState('0')
  const [widMain, setWidMain] = useState('15')
  const [widIn, setWidIn] = useState('0')
  const [thickMain, setThickMain] = useState(unitSystem === 'imperial' ? '5' : '0.125')

  // Mix / Wall specifics
  const [mixGrade, setMixGrade] = useState<ConcreteMixGrade>('M20 (1:1.5:3)')
  const [wallThick, setWallThick] = useState<4.5 | 9>(9)
  const [mortarRatio, setMortarRatio] = useState<'1:4' | '1:6'>('1:6')

  const areaResult = useMemo(
    () =>
      calculateSurfaceArea({
        unitSystem,
        lengthMain: Number(lenMain) || 0,
        lengthInches: Number(lenIn) || 0,
        widthMain: Number(widMain) || 0,
        widthInches: Number(widIn) || 0,
      }),
    [unitSystem, lenMain, lenIn, widMain, widIn]
  )

  const volResult = useMemo(
    () =>
      calculateVolume({
        unitSystem,
        lengthMain: Number(lenMain) || 0,
        lengthInches: Number(lenIn) || 0,
        widthMain: Number(widMain) || 0,
        widthInches: Number(widIn) || 0,
        thicknessMain: Number(thickMain) || 0,
      }),
    [unitSystem, lenMain, lenIn, widMain, widIn, thickMain]
  )

  const concreteEst = useMemo(
    () => estimateConcreteQuantities(volResult.cuM, mixGrade),
    [volResult.cuM, mixGrade]
  )

  const brickEst = useMemo(
    () =>
      estimateBrickworkQuantities({
        wallAreaSqFt: areaResult.sqFt,
        thicknessInches: wallThick,
        mortarRatio,
      }),
    [areaResult.sqFt, wallThick, mortarRatio]
  )

  function handleInsert() {
    if (!onInsertToBoq) return
    if (mode === 'area') {
      const qty = unitSystem === 'imperial' ? areaResult.sqFt : areaResult.sqM
      const unit = unitSystem === 'imperial' ? 'sqft' : 'sqm'
      onInsertToBoq({
        category: 'Flooring & Civil Area',
        description: `Measured area (${areaResult.sqFt} sq.ft / ${areaResult.sqM} sq.m)`,
        quantity: qty,
        unit,
      })
    } else if (mode === 'concrete') {
      onInsertToBoq({
        category: 'RCC & Concrete',
        description: `${mixGrade} Concrete Work (${concreteEst.wetCuM} Cu.M · ~${concreteEst.cementBags50kg} bags cement, ${concreteEst.sandCft} cft sand, ${concreteEst.aggregateCft} cft aggregate)`,
        quantity: volResult.cuFt,
        unit: unitSystem === 'imperial' ? 'sqft' : 'sqm',
      })
    } else {
      onInsertToBoq({
        category: 'Masonry & Brickwork',
        description: `${wallThick}" Brick Masonry (${mortarRatio} mortar · ~${brickEst.estimatedBricksNos} bricks, ${brickEst.cementBags50kg} bags cement)`,
        quantity: unitSystem === 'imperial' ? areaResult.sqFt : areaResult.sqM,
        unit: unitSystem === 'imperial' ? 'sqft' : 'sqm',
      })
    }
  }

  return (
    <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Calculator className="h-4 w-4 text-primary-700" />
          <h4 className="text-xs font-bold uppercase tracking-wider text-gray-800">
            Unit-Flexible Engineering Calculator (Metric & Feet/Inches)
          </h4>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-lg bg-white border border-gray-300 p-0.5 text-[11px]">
            <button
              type="button"
              onClick={() => {
                onUnitSystemChange('imperial')
                setThickMain('5')
              }}
              className={`px-2.5 py-1 rounded font-semibold ${
                unitSystem === 'imperial' ? 'bg-primary-950 text-white' : 'text-gray-600'
              }`}
            >
              Feet & Inches
            </button>
            <button
              type="button"
              onClick={() => {
                onUnitSystemChange('metric')
                setThickMain('0.125')
              }}
              className={`px-2.5 py-1 rounded font-semibold ${
                unitSystem === 'metric' ? 'bg-primary-950 text-white' : 'text-gray-600'
              }`}
            >
              Metric (Meters)
            </button>
          </div>
        </div>
      </div>

      {/* Mode tabs */}
      <div className="flex flex-wrap gap-1.5">
        {(
          [
            { id: 'area', label: 'Floor / Slab / Paint Area' },
            { id: 'concrete', label: 'RCC Concrete & Mix Bags' },
            { id: 'brickwork', label: 'Brickwork & Mortar' },
          ] as const
        ).map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => setMode(m.id)}
            className={`px-3 py-1 rounded-md text-xs font-semibold border ${
              mode === m.id
                ? 'bg-indigo-50 text-indigo-800 border-indigo-300'
                : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-100'
            }`}
          >
            {m.label}
          </button>
        ))}
      </div>

      {/* Dimension Inputs */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <div>
          <label className="block text-[11px] font-medium text-gray-600 mb-1">
            Length ({unitSystem === 'imperial' ? 'ft' : 'm'})
          </label>
          <input
            type="number"
            min="0"
            step="0.01"
            value={lenMain}
            onChange={(e) => setLenMain(e.target.value)}
            className="w-full px-2.5 py-1.5 bg-white border border-gray-300 rounded text-xs font-mono"
          />
        </div>
        {unitSystem === 'imperial' && (
          <div>
            <label className="block text-[11px] font-medium text-gray-600 mb-1">Len (in)</label>
            <input
              type="number"
              min="0"
              max="11.9"
              step="0.5"
              value={lenIn}
              onChange={(e) => setLenIn(e.target.value)}
              className="w-full px-2.5 py-1.5 bg-white border border-gray-300 rounded text-xs font-mono"
            />
          </div>
        )}
        <div>
          <label className="block text-[11px] font-medium text-gray-600 mb-1">
            {mode === 'brickwork' ? 'Height' : 'Width'} ({unitSystem === 'imperial' ? 'ft' : 'm'})
          </label>
          <input
            type="number"
            min="0"
            step="0.01"
            value={widMain}
            onChange={(e) => setWidMain(e.target.value)}
            className="w-full px-2.5 py-1.5 bg-white border border-gray-300 rounded text-xs font-mono"
          />
        </div>
        {unitSystem === 'imperial' && (
          <div>
            <label className="block text-[11px] font-medium text-gray-600 mb-1">Wid/Ht (in)</label>
            <input
              type="number"
              min="0"
              max="11.9"
              step="0.5"
              value={widIn}
              onChange={(e) => setWidIn(e.target.value)}
              className="w-full px-2.5 py-1.5 bg-white border border-gray-300 rounded text-xs font-mono"
            />
          </div>
        )}

        {mode === 'concrete' && (
          <div>
            <label className="block text-[11px] font-medium text-gray-600 mb-1">
              Thickness ({unitSystem === 'imperial' ? 'inches' : 'meters'})
            </label>
            <input
              type="number"
              min="0"
              step="0.01"
              value={thickMain}
              onChange={(e) => setThickMain(e.target.value)}
              className="w-full px-2.5 py-1.5 bg-white border border-gray-300 rounded text-xs font-mono"
            />
          </div>
        )}
      </div>

      {mode === 'concrete' && (
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <label className="font-semibold text-gray-700">Nominal Mix:</label>
          {(['M15 (1:2:4)', 'M20 (1:1.5:3)', 'M25 (1:1:2)'] as ConcreteMixGrade[]).map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => setMixGrade(g)}
              className={`px-2.5 py-1 rounded border text-[11px] font-semibold ${
                mixGrade === g
                  ? 'bg-primary-950 text-white border-primary-950'
                  : 'bg-white text-gray-700 border-gray-300'
              }`}
            >
              {g}
            </button>
          ))}
        </div>
      )}

      {mode === 'brickwork' && (
        <div className="flex flex-wrap items-center gap-4 text-xs">
          <div className="flex items-center gap-1.5">
            <span className="font-semibold text-gray-700">Wall:</span>
            <button
              type="button"
              onClick={() => setWallThick(4.5)}
              className={`px-2.5 py-1 rounded border text-[11px] font-semibold ${
                wallThick === 4.5 ? 'bg-primary-950 text-white' : 'bg-white text-gray-700'
              }`}
            >
              4.5&quot; Half-Brick
            </button>
            <button
              type="button"
              onClick={() => setWallThick(9)}
              className={`px-2.5 py-1 rounded border text-[11px] font-semibold ${
                wallThick === 9 ? 'bg-primary-950 text-white' : 'bg-white text-gray-700'
              }`}
            >
              9&quot; Full Wall
            </button>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="font-semibold text-gray-700">Mortar:</span>
            <button
              type="button"
              onClick={() => setMortarRatio('1:4')}
              className={`px-2.5 py-1 rounded border text-[11px] font-semibold ${
                mortarRatio === '1:4' ? 'bg-primary-950 text-white' : 'bg-white text-gray-700'
              }`}
            >
              1:4 Rich
            </button>
            <button
              type="button"
              onClick={() => setMortarRatio('1:6')}
              className={`px-2.5 py-1 rounded border text-[11px] font-semibold ${
                mortarRatio === '1:6' ? 'bg-primary-950 text-white' : 'bg-white text-gray-700'
              }`}
            >
              1:6 Standard
            </button>
          </div>
        </div>
      )}

      {/* Results Strip */}
      <div className="bg-white border border-gray-200 rounded-lg p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
        {mode === 'area' && (
          <div className="flex flex-wrap gap-4">
            <span>
              Area: <strong className="font-mono text-gray-900">{areaResult.sqFt} Sq.Ft</strong> (
              <strong className="font-mono text-gray-900">{areaResult.sqM} Sq.M</strong>)
            </span>
            <span className="text-gray-500">
              Perimeter: {areaResult.perimeterFt} ft / {areaResult.perimeterM} m
            </span>
          </div>
        )}

        {mode === 'concrete' && (
          <div className="flex flex-wrap gap-4">
            <span>
              Wet Vol: <strong className="font-mono text-gray-900">{volResult.cuM} Cu.M</strong> ({volResult.cuFt} Cu.Ft · {volResult.brass} Brass)
            </span>
            <span className="text-indigo-800 font-semibold">
              Est. Material: {concreteEst.cementBags50kg} bags Cement · {concreteEst.sandCft} cft Sand · {concreteEst.aggregateCft} cft Aggregate
            </span>
          </div>
        )}

        {mode === 'brickwork' && (
          <div className="flex flex-wrap gap-4">
            <span>
              Wall Vol: <strong className="font-mono text-gray-900">{brickEst.wallCuM} Cu.M</strong> ({areaResult.sqFt} Sq.Ft)
            </span>
            <span className="text-indigo-800 font-semibold">
              Est. Material: {brickEst.estimatedBricksNos} Bricks · {brickEst.cementBags50kg} bags Cement · {brickEst.sandCft} cft Sand
            </span>
          </div>
        )}

        {onInsertToBoq && (
          <button
            type="button"
            onClick={handleInsert}
            className="px-3 py-1.5 text-xs font-semibold text-white bg-indigo-700 rounded-lg hover:bg-indigo-800 inline-flex items-center gap-1.5 shrink-0"
          >
            <ArrowDownCircle className="h-3.5 w-3.5" />
            Insert Qty into BOQ
          </button>
        )}
      </div>
    </div>
  )
}
