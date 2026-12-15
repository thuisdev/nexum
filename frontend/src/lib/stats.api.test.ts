import { describe, expect, it } from 'vitest'

import { formatUsdcStat } from './stats.api'

describe('formatUsdcStat', () => {
  it('does not show a positive amount as zero', () => {
    expect(formatUsdcStat('0.40')).toBe('<1')
    expect(formatUsdcStat('0.01')).toBe('<1')
  })

  it('rounds a half dollar up to 1', () => {
    expect(formatUsdcStat('0.50')).toBe('1')
  })

  it('shows an exact zero as 0', () => {
    expect(formatUsdcStat('0')).toBe('0')
    expect(formatUsdcStat('0.00')).toBe('0')
  })

  it('does not treat an invalid amount as zero', () => {
    expect(formatUsdcStat('nope')).toBe('—')
  })
})
