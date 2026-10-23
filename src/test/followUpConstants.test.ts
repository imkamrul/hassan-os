import { describe, it, expect } from 'vitest'
import { FOLLOW_UP_PRIORITIES, FOLLOW_UP_STATUSES } from '../types/followUp'

describe('Follow-up Types and Statuses', () => {
  it('contains valid status lifecycle', () => {
    expect(FOLLOW_UP_STATUSES).toEqual(['Pending', 'Completed', 'Cancelled'])
  })

  it('contains valid priority scale', () => {
    expect(FOLLOW_UP_PRIORITIES).toEqual(['Low', 'Medium', 'High', 'Urgent'])
  })
})
