import { describe, expect, it } from 'vitest'
import { formatAssamArea, haversineDistanceKm } from '../types/property'

describe('Ecosystem Marketplace: Assam Land Area & GPS Distance', () => {
  it('converts sq.ft to Assam Bigha, Katha, and Lessa accurately', () => {
    expect(formatAssamArea(14400)).toBe('1 Bigha')
    expect(formatAssamArea(2880)).toBe('1 Katha')
    expect(formatAssamArea(144)).toBe('1 Lessa')
    expect(formatAssamArea(17424)).toBe('1 Bigha · 1 Katha · 1 Lessa')
  })

  it('computes Haversine GPS distance in km', () => {
    // Jagiroad to Morigaon Town (~20 km)
    const km = haversineDistanceKm(26.1211, 92.1931, 26.2528, 92.3423)
    expect(km).toBeGreaterThan(15)
    expect(km).toBeLessThan(26)
  })
})
