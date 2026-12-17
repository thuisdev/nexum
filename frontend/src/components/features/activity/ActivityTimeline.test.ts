import { describe, expect, it } from 'vitest'

import { activityLabel, activityTone } from './ActivityTimeline'

describe('activityLabel', () => {
  it('describes a cancelled or declined invite', () => {
    expect(activityLabel('FREELANCER_INVITE_CANCELLED')).toBe('cancelled an invite')
    expect(activityLabel('FREELANCER_DECLINED')).toBe('declined an invite')
  })
})

describe('activityTone', () => {
  it('does not treat a cancelled invite as a new invite', () => {
    expect(activityTone('FREELANCER_INVITE_CANCELLED')).toBe('default')
    expect(activityTone('FREELANCER_INVITED')).toBe('submitted')
  })

  it('keeps an accepted invite as an approval', () => {
    expect(activityTone('FREELANCER_ACCEPTED')).toBe('approved')
  })
})
